// SPOTIFY'S DECEMBER 2026 CHANGES (2026-12-19). Several tracks and several
// albums in one call came back to an app like the house's, with `label` on a
// whole album and `available_markets` on a track, and search gained its one
// best match. Measured that day on the house's own app; these hold what the
// house does with them: a program's songs looked up in one call and not one
// each, the way back when that call is refused, the label on a set's page,
// and a search that leaves out what the house's country cannot play.

import { test } from "node:test";
import assert from "node:assert/strict";

import { __test } from "../worker.js";
import { spotifyCatalog, TRACKS_MOST, ALBUMS_MOST } from "../spotify.js";
import { resolveProgramTracks, albumLabels, trackRecord } from "../shelf.js";
import { describeTrack, originalsFirst } from "../playback.js";
import { houseMarket, outOfMarket } from "../services.js";
import { renderProgram } from "../programs.js";
import { makeEnv, installFetch } from "./harness.js";

const { callTool } = __test;

const ID = (n) => String(n).padStart(22, "0");
const song = (n, over = {}) => ({
  uri: `spotify:track:${ID(n)}`, id: ID(n), type: "track", name: `Song ${n}`, duration_ms: 200000,
  artists: [{ name: "MFSB" }], album: { id: ID(9000 + n), name: `Record ${n}`, album_type: "album", release_date: "1973-01-01" },
  ...over,
});
// A catalog over a stand-in for the Worker's transport: every call is kept,
// and `answer` says what Spotify says.
function fakeCatalog(answer) {
  const calls = [];
  const cat = spotifyCatalog(async (method, path, opts = {}) => {
    calls.push({ method, path, params: opts.params ?? {} });
    return answer(path, opts.params ?? {});
  });
  return { cat, calls };
}
const refused = (status) => Object.assign(new Error(`GET -> ${status}`), { status });
const claims = (n) => Array.from({ length: n }, (_, i) => ({ uri: `spotify:track:${ID(i + 1)}`, artist: "MFSB", where: `track ${i + 1}` }));
const several = (path, params, make) => ({ [path.slice(1)]: params.ids.split(",").map(make) });

// ------------------------------------------------------------ the adapter

test("several tracks: a hundred ids a call, in the order asked, null kept in its place", async () => {
  const { cat, calls } = fakeCatalog((path, p) => several(path, p, (id) => (id === ID(3) ? null : song(Number(id)))));
  const ids = Array.from({ length: 205 }, (_, i) => ID(i + 1));
  const got = await cat.tracks(ids);
  assert.deepEqual(calls.map((c) => [c.path, c.params.ids.split(",").length]), [["/tracks", 100], ["/tracks", 100], ["/tracks", 5]]);
  assert.equal(TRACKS_MOST, 100);
  assert.equal(got.length, 205);
  assert.equal(got[2], null, "the id Spotify does not know is null where it was asked");
  assert.deepEqual([got[0].id, got[100].id, got[204].id], [ID(1), ID(101), ID(205)]);
});

test("several albums: twenty ids a call", async () => {
  const { cat, calls } = fakeCatalog((path, p) => several(path, p, (id) => ({ id, label: `Label ${Number(id)}` })));
  const got = await cat.albums(Array.from({ length: 45 }, (_, i) => ID(i + 1)));
  assert.deepEqual(calls.map((c) => c.params.ids.split(",").length), [20, 20, 5]);
  assert.equal(ALBUMS_MOST, 20);
  assert.deepEqual([got[0].label, got[44].label], ["Label 1", "Label 45"]);
});

test("an answer that is not one entry per id is refused whole, never read one track as another", async () => {
  const { cat } = fakeCatalog(() => ({ tracks: [song(1)] }));
  await assert.rejects(() => cat.tracks([ID(1), ID(2)]), (e) => e.shape === true);
  const { cat: bare } = fakeCatalog(() => ({}));
  await assert.rejects(() => bare.tracks([ID(1)]), (e) => e.shape === true);
});

test("search asks for the best match only when told to, and puts it first, once", async () => {
  const answer = () => ({ tracks: { items: [song(1), song(2), song(3)] }, best_match: { items: [song(2)] } });
  const { cat, calls } = fakeCatalog(answer);
  const plain = await cat.search("x", 3);
  assert.equal(calls[0].params.best_match, undefined, "the recording finder's search is as it was");
  assert.deepEqual(plain.map((t) => t.id), [ID(1), ID(2), ID(3)]);
  const best = await cat.search("x", 3, { best: true });
  assert.equal(calls[1].params.best_match, "true");
  assert.deepEqual(best.map((t) => [t.id, t.best_match === true]), [[ID(2), true], [ID(1), false], [ID(3), false]]);
});

test("a best match that is not among the results is added, and the list stays as long as asked", async () => {
  const { cat } = fakeCatalog(() => ({ tracks: { items: [song(1), song(2)] }, best_match: { items: [song(7)] } }));
  assert.deepEqual((await cat.search("x", 2, { best: true })).map((t) => t.id), [ID(7), ID(1)]);
  // No best match, or one that is not a track: the results as they came.
  const { cat: none } = fakeCatalog(() => ({ tracks: { items: [song(1)] }, best_match: { items: [] } }));
  assert.deepEqual((await none.search("x", 2, { best: true })).map((t) => [t.id, t.best_match]), [[ID(1), undefined]]);
  const { cat: other } = fakeCatalog(() => ({ tracks: { items: [song(1)] }, best_match: { items: [{ type: "album", uri: "spotify:album:a" }] } }));
  assert.deepEqual((await other.search("x", 2, { best: true })).map((t) => t.id), [ID(1)]);
});

// ------------------------------------------------- a program's lookups

test("a program's fifteen songs are one track call and one label call, where they were fifteen", async () => {
  const { cat, calls } = fakeCatalog((path, p) => (path === "/tracks"
    ? several(path, p, (id) => song(Number(id)))
    : several(path, p, (id) => ({ id, label: `Label ${Number(id) - 9000}` }))));
  const { tracks } = await resolveProgramTracks(makeEnv(), cat, claims(15), null);
  assert.deepEqual(calls.map((c) => c.path), ["/tracks", "/albums"]);
  assert.deepEqual(tracks.map((t) => t.title), Array.from({ length: 15 }, (_, i) => `Song ${i + 1}`), "in the order claimed");
  assert.deepEqual([tracks[0].label, tracks[14].label], ["Label 1", "Label 15"]);
});

test("the one call refused: each track is asked for by itself, as before", async () => {
  const { cat, calls } = fakeCatalog((path) => {
    if (path === "/tracks") throw refused(403);
    if (path === "/albums") throw refused(403);
    return song(Number(path.split("/").pop()));
  });
  const { tracks } = await resolveProgramTracks(makeEnv(), cat, claims(3), null);
  assert.deepEqual(calls.map((c) => c.path).sort(), ["/albums", "/tracks", `/tracks/${ID(1)}`, `/tracks/${ID(2)}`, `/tracks/${ID(3)}`].sort());
  assert.deepEqual(tracks.map((t) => t.title), ["Song 1", "Song 2", "Song 3"]);
  assert.equal(tracks[0].label, undefined, "no label is no failure");
});

test("a quota on the one call is the quota: nothing is asked again one by one", async () => {
  const { cat, calls } = fakeCatalog(() => { throw refused(429); });
  await assert.rejects(() => resolveProgramTracks(makeEnv(), cat, claims(3), null), (e) => e.status === 429);
  assert.equal(calls.length, 1);
});

test("an id Spotify does not know is named, as it always was", async () => {
  const { cat } = fakeCatalog((path, p) => (path === "/tracks" ? several(path, p, (id) => (id === ID(2) ? null : song(Number(id)))) : several(path, p, () => null)));
  await assert.rejects(() => resolveProgramTracks(makeEnv(), cat, claims(3), null),
    /track 2: spotify:track:0+2 is not a track Spotify will return/);
});

test("labels wait when the lookups are short, and a failed label call fails nothing", async () => {
  const { cat, calls } = fakeCatalog((path, p) => several(path, p, (id) => ({ id, label: "Atlantic" })));
  const none = await albumLabels({ __budget: { remaining: 5 } }, cat, [song(1)]);
  assert.equal(none.size, 0);
  assert.equal(calls.length, 0, "not asked: a set's write comes first");
  const some = await albumLabels({ __budget: { remaining: 30 } }, cat, [song(1), song(1), { album: { id: "not-an-id" } }, null]);
  assert.deepEqual([...some], [[ID(9001), "Atlantic"]]);
  assert.equal(calls.length, 1);
  const { cat: down } = fakeCatalog(() => { throw refused(500); });
  assert.equal((await albumLabels({}, down, [song(1)])).size, 0);
  // Tidal has no such call.
  assert.equal((await albumLabels({}, { name: "tidal" }, [song(1)])).size, 0);
});

// ------------------------------------------------ the house's country

test("a track Spotify does not offer in the house's country is marked, one with no list is not judged", () => {
  assert.equal(houseMarket({ TIDAL_COUNTRY: "us" }), "US");
  assert.equal(houseMarket({}), null);
  assert.equal(outOfMarket({ available_markets: ["NL", "DE"] }, "US"), true);
  assert.equal(outOfMarket({ available_markets: ["NL", "US"] }, "US"), false);
  assert.equal(outOfMarket({}, "US"), false, "no list is not nowhere");
  assert.equal(outOfMarket({ available_markets: ["NL"] }, null), false, "a house that names no country checks nothing");
  assert.equal(trackRecord(song(1, { available_markets: ["NL"] }), { market: "US" }).unplayable, true);
  assert.equal(trackRecord(song(1, { available_markets: ["US"] }), { market: "US" }).unplayable, undefined);
});

function searching(items, best = null) {
  const f = installFetch();
  const inner = globalThis.fetch;
  const asked = [];
  globalThis.fetch = async (u, init = {}) => {
    const url = new URL(String(u));
    if (url.hostname === "api.spotify.com" && url.pathname === "/v1/search") {
      asked.push(Object.fromEntries(url.searchParams));
      return Response.json({ tracks: { items }, ...(best ? { best_match: { items: [best] } } : {}) });
    }
    return inner(u, init);
  };
  return { asked, restore() { globalThis.fetch = inner; f.restore(); } };
}

test("search_tracks leaves out what the house's country cannot play, and says how many", async () => {
  const s = searching([song(1, { available_markets: ["NL"] }), song(2, { available_markets: ["US", "NL"] }), song(3)]);
  try {
    const e = makeEnv(); e.TIDAL_COUNTRY = "US";
    const out = await callTool(e, "search_tracks", { catalog: "spotify", queries: [{ title: "Song", artist: "MFSB" }] }, { remaining: 40 });
    assert.deepEqual(out.resolved[0].results.map((r) => r.title), ["Song 2", "Song 3"]);
    assert.match(out.note_market, /^1 result was left out: Spotify does not offer it in this house's country \(US\)/);
    assert.equal(s.asked[0].best_match, "true", "the same one call asks for the best match");
    assert.equal(s.asked.length, 1);
    // A house that names no country is not checked.
    const bare = makeEnv(); delete bare.TIDAL_COUNTRY;
    const all = await callTool(bare, "search_tracks", { catalog: "spotify", queries: [{ title: "Song", artist: "MFSB" }] }, { remaining: 40 });
    assert.equal(all.resolved[0].results.length, 3);
    assert.equal(all.note_market, undefined);
  } finally { s.restore(); }
});

test("search_tracks: the best match first and marked, a compilation said, the original ahead of it", async () => {
  const comp = song(1, { name: "Respect", album: { id: ID(9001), name: "The Very Best of", album_type: "compilation", release_date: "2017" } });
  const orig = song(2, { name: "Respect", album: { id: ID(9002), name: "I Never Loved a Man", album_type: "album", release_date: "1967" } });
  const s = searching([comp, song(3), orig], song(3));
  try {
    const out = await callTool(makeEnv(), "search_tracks", { catalog: "spotify", queries: [{ title: "Respect", artist: "MFSB" }] }, { remaining: 40 });
    assert.deepEqual(out.resolved[0].results.map((r) => [r.album, r.best_match, r.compilation]),
      [["Record 3", true, undefined], ["I Never Loved a Man", undefined, undefined], ["The Very Best of", undefined, true]]);
  } finally { s.restore(); }
});

test("originalsFirst moves only the same song by the same act, and nothing else", () => {
  const c = (n, name, type, artist = "A") => song(n, { name, artists: [{ name: artist }], album: { album_type: type } });
  const ids = (list) => originalsFirst(list).map((t) => Number(t.id));
  assert.deepEqual(ids([c(1, "X", "compilation"), c(2, "Y", "album"), c(3, "x ", "single")]), [3, 1, 2], "the single of the same song goes ahead");
  assert.deepEqual(ids([c(1, "X", "compilation"), c(2, "X - Live", "album"), c(3, "X", "album", "B")]), [1, 2, 3], "a live take or another act's is another song");
  assert.deepEqual(ids([c(1, "X", "album"), c(2, "X", "compilation")]), [1, 2]);
  assert.deepEqual(ids([c(1, "X", "compilation"), c(2, "X", "compilation")]), [1, 2]);
  assert.equal(describeTrack(c(1, "X", "album")).compilation, undefined);
});

// ------------------------------------------------------------ the page

test("a set's page prints the label after the record, and not when it only repeats the act", () => {
  const page = (label) => renderProgram({
    slug: "s", dj: "Hank", shape: "setlist", title: "T", thesis: "Why.",
    sections: [{ heading: "The set", prose: [], tracks: [{ uri: "spotify:track:a", title: "Respect", artist: "Aretha Franklin",
      album: "I Never Loved a Man the Way I Love You", released: "1967", duration: "2:27", ...(label ? { label } : {}) }] }],
  });
  assert.match(page("Rhino <Atlantic>"), /<span class="album">I Never Loved a Man the Way I Love You<\/span><span class="rel">Rhino &lt;Atlantic&gt;<\/span>/);
  assert.doesNotMatch(page("aretha franklin"), /class="rel">aretha franklin/);
  assert.doesNotMatch(page(null), /Rhino/);
});
