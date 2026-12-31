// ABOUT THIS SONG, WITHOUT THE WAIT (the owner, 2026-12-30, asked how the text
// could be fixed, then: "yes, build both parts"). Their logs of two evenings
// at the TV: the song's answer took 11.2 s at the median the first time a
// song was asked about (46 of 53 over 5 s); asked again it took 0.5 s for
// most artists, and over 5 s on all 15 asks for Fine, whose story no source
// had answered for, so nothing was kept and every look asked again.
// Part 1: the page asks for what the house already keeps beside the full
// ask (…/tv/song?kept=1: its own records, nobody outside), so the rows and
// what is known are there at once and the rest takes its place when it comes.
// Part 2: a source that did not answer is left alone for a quarter of an hour.
import { test } from "node:test";
import assert from "node:assert/strict";

import worker from "../worker.js";
import { songFacts } from "../musicbrainz.js";
import { artistNote, lastfmSongText, songExtra, THIN } from "../songextra.js";
import { readMore } from "../readmore.js";
import { geniusSong } from "../genius.js";
import { renderTv } from "../tv.js";
import { aboutView, askLink } from "../about.js";
import { makeEnv } from "./harness.js";

const KEY = "abcdefabcdefabcdefabcdef";
const env = (extra = {}) => Object.assign(makeEnv(), { PROGRAM_LIBRARY_KEY: KEY, HOUSE_TZ: "America/Los_Angeles", ROOM_DEVICES: JSON.stringify(["Pro Plus"]),
  ARTIST_LOOKUP: "on", LASTFM_KEY: "0123456789abcdef0123", __mbSleep: async () => {}, ...extra });
const call = (e, path) => worker.fetch(new Request(`https://x.test/buttons/${KEY}${path}`), e, { waitUntil() {} });
const BIO = "Darondo recorded a handful of singles in the Bay Area in the early 1970s, drove a white Rolls-Royce, opened for James Brown and then left music for decades before the records were found again.";
const ARTICLE = `"Legs" is a song. ${"It has a long article of its own on Wikipedia, with a full opening paragraph. ".repeat(6)}`;

// The open databases, and a switch that makes every one of them busy.
function outside({ article = ARTICLE } = {}) {
  const real = globalThis.fetch, state = { asked: [], busy: false };
  globalThis.fetch = async (u) => {
    const url = String(u);
    if (!/musicbrainz|wikidata|wikipedia|audioscrobbler|genius\.com|guardianapis/.test(url)) return new Response("{}", { status: 404 });
    state.asked.push(url);
    if (state.busy) return new Response("busy", { status: 503 });
    if (url.includes("musicbrainz.org/ws/2/recording?")) return Response.json({ recordings: [{ id: "rec-1", score: 100 }] });
    if (url.includes("musicbrainz.org/ws/2/recording/rec-1")) return Response.json({ id: "rec-1", relations: [{ "target-type": "work", type: "performance",
      work: { title: "Legs", relations: [{ "target-type": "url", url: { resource: "https://www.wikidata.org/wiki/Q7" } }] } }] });
    if (url.includes("musicbrainz.org/ws/2/artist?")) return Response.json({ artists: [{ id: "art-1", score: 100, name: "Darondo" }] });
    if (url.includes("musicbrainz.org/ws/2/artist/art-1")) return Response.json({ relations: [] });
    if (url.includes("wikidata.org") && url.includes("ids=Q7")) return Response.json({ entities: { Q7: { sitelinks: { enwiki: { title: "Legs (song)" } } } } });
    if (url.includes("wikipedia.org/api/rest_v1/page/summary/Legs")) return Response.json({ type: "standard", title: "Legs (song)", extract: article,
      content_urls: { desktop: { page: "https://en.wikipedia.org/wiki/Legs_(song)" } } });
    if (url.includes("artist.getInfo")) return Response.json({ artist: { name: "Darondo", bio: { content: BIO } } });
    if (url.includes("track.getInfo")) return Response.json({ error: 6, message: "Track not found" });
    return new Response("{}", { status: 404 });
  };
  state.restore = () => { globalThis.fetch = real; };
  return state;
}
const marks = async (e) => (await e.PROGRAMS.list({ prefix: "mbmiss:x-" })).keys.map((k) => k.name);

test("a source that did not answer is left alone for a quarter of an hour, then asked again", async () => {
  const o = outside(), e = env();
  try {
    o.busy = true;
    assert.equal(await artistNote(e, "Darondo", { title: "Legs" }), null);
    const story = () => o.asked.filter((x) => /ws\/2\/artist|artist\.getInfo/.test(x)).length, first = story();
    assert.ok(first > 0, "it was asked");
    assert.deepEqual(await marks(e), ["mbmiss:x-artistnote2:darondo"], "a short mark, and no story kept");
    assert.equal(await e.PROGRAMS.get("artistnote2:darondo"), null);
    // The next looks ask nobody, whatever the song.
    assert.equal(await artistNote(e, "Darondo", { title: "Legs" }), null);
    assert.equal(await artistNote(e, "Darondo", { title: "Didn't I" }), null);
    assert.equal((await songExtra(e, { title: "Legs", artist: "Darondo" }))?.artist ?? null, null);
    assert.equal(story(), first, "not asked again while the mark stands");
    // The mark gone (15 minutes on), the source well again: asked, and kept for good.
    await e.PROGRAMS.delete("mbmiss:x-artistnote2:darondo"); o.busy = false;
    assert.equal((await artistNote(e, "Darondo", { title: "Legs" })).text, BIO);
    const n = o.asked.length;
    assert.equal((await artistNote(e, "Darondo", { title: "Legs" })).text, BIO);
    assert.equal(o.asked.length, n, "kept");
    assert.deepEqual(await marks(e), ["mbmiss:x-lfsong:darondo-legs"], "only the song's own Last.fm text, tried while it was busy, still waits");
  } finally { o.restore(); }
});

test("the mark is short: it is written to pass in fifteen minutes", async () => {
  const o = outside(), e = env(), puts = [];
  const put = e.PROGRAMS.put.bind(e.PROGRAMS);
  e.PROGRAMS.put = (k, v, opt) => { puts.push([k, opt?.expirationTtl]); return put(k, v, opt); };
  try {
    o.busy = true;
    await lastfmSongText(e, { title: "Legs", artist: "Darondo" });
    assert.deepEqual(puts.filter(([k]) => k.startsWith("mbmiss:x-")), [["mbmiss:x-lfsong:darondo-legs", 900]]);
  } finally { o.restore(); }
});

test("kept only: each source gives what the house keeps and asks nobody", async () => {
  const o = outside(), e = env({ GENIUS_TOKEN: "g".repeat(40), GUARDIAN_KEY: "k".repeat(36) });
  try {
    // Never looked up: nothing, and for the facts "not known yet" (undefined), which is not "nobody knows it" (null).
    assert.equal(await songFacts(e, "", 0, { title: "Legs", artist: "Darondo", keptOnly: true }), undefined);
    assert.equal(await geniusSong(e, { title: "Legs", artist: "Darondo", keptOnly: true }), null);
    assert.equal(await lastfmSongText(e, { title: "Legs", artist: "Darondo" }, { keptOnly: true }), null);
    assert.equal(await songExtra(e, { title: "Legs", artist: "Darondo" }, { keptOnly: true }), null);
    assert.equal(await readMore(e, "Darondo", { keptOnly: true }), null);
    assert.deepEqual(o.asked, [], "nobody outside was asked");
    assert.deepEqual(await marks(e), [], "and no mark left: nothing was tried");
    // Looked up once, the same reads give it back.
    const facts = await songFacts(e, "", 0, { title: "Legs", artist: "Darondo" });
    assert.ok(facts.wiki.text.length >= THIN);
    await artistNote(e, "Darondo", { title: "Legs" });
    const n = o.asked.length;
    assert.deepEqual(await songFacts(e, "", 0, { title: "Legs", artist: "Darondo", keptOnly: true }), facts);
    assert.equal((await songExtra(e, { title: "Legs", artist: "Darondo" }, { keptOnly: true })).artist.text, BIO);
    assert.equal(o.asked.length, n);
    // A song nobody knows is kept as that: null, not "not known yet".
    const none = env({ LASTFM_KEY: "" }), o2 = o; o2.busy = false;
    globalThis.fetch = async () => Response.json({ recordings: [], artists: [] });
    assert.equal(await songFacts(none, "", 0, { title: "Nothing", artist: "Nobody" }), null);
    assert.equal(await songFacts(none, "", 0, { title: "Nothing", artist: "Nobody", keptOnly: true }), null);
  } finally { o.restore(); }
});

test("through the house: kept=1 answers from its own records while the full ask waits, and holds the same once the full ask has been", async () => {
  const o = outside(), e = env();
  try {
    const at = "/tv/song?uri=x&t=Legs&a=Darondo&al=Let%20My%20People%20Go&isrc=&ms=0";
    // A song never asked about: nothing kept, said as pending, nobody outside asked.
    const cold = await (await call(e, `${at}&kept=1`)).json();
    assert.deepEqual(Object.keys(cold).sort(), ["extra", "facts", "find", "genius", "pending", "read", "who"]);
    assert.deepEqual([cold.facts, cold.genius, cold.extra, cold.pending], [null, null, null, true]);
    assert.equal(cold.who.name, "Darondo");
    assert.deepEqual(o.asked, [], "the first answer asks nobody");
    // The full ask does the lookups, as before.
    const full = await (await call(e, at)).json();
    assert.ok(full.facts.wiki.text.length >= THIN); assert.equal("who" in full, false); assert.equal("pending" in full, false);
    const n = o.asked.length; assert.ok(n > 0);
    // From then on the first answer is the whole of it.
    const warm = await (await call(e, `${at}&kept=1`)).json();
    assert.deepEqual([warm.facts, warm.genius, warm.extra, warm.read, warm.find], [full.facts, full.genius, full.extra, full.read, full.find]);
    assert.equal(warm.pending, false);
    assert.equal(o.asked.length, n, "still nobody asked");
    // The page of 2026-12-30 asked for the artist's row alone: answered as it was.
    assert.deepEqual(Object.keys(await (await call(e, `${at}&who=1`)).json()), ["who"]);
    assert.deepEqual(await (await call(e, "/tv/song?uri=x&t=&a=&kept=1")).json(), { facts: null, genius: null, extra: null, read: null, find: null, who: null, pending: false });
  } finally { o.restore(); }
});

test("through the house: a thin song's extra is not guessed before its facts are known, and is there once they are", async () => {
  const o = outside({ article: "" }), e = env();
  try {
    const at = "/tv/song?uri=x&t=Legs&a=Darondo&isrc=&ms=0";
    // The artist's story is kept from another song; this song was never looked up.
    await artistNote(e, "Darondo", { title: "Didn't I" });
    const cold = await (await call(e, `${at}&kept=1`)).json();
    assert.equal(cold.extra, null, "whether little is said of the song is not known yet");
    assert.equal(cold.pending, true);
    assert.equal(cold.who.note, true, "the artist's row already knows the story");
    const full = await (await call(e, at)).json();
    assert.equal(full.extra.artist.text, BIO);
    const warm = await (await call(e, `${at}&kept=1`)).json();
    assert.equal(warm.extra.artist.text, BIO); assert.equal(warm.pending, false);
  } finally { o.restore(); }
});

test("through the house: with every source busy the first answer is still at once, and the busy ones are asked once", async () => {
  const o = outside(), e = env();
  try {
    o.busy = true;
    const at = "/tv/song?uri=x&t=Legs&a=Darondo&isrc=&ms=0";
    await call(e, at);
    const n = o.asked.length; assert.ok(n > 0);
    o.asked.length = 0;
    const kept = await (await call(e, `${at}&kept=1`)).json();
    assert.deepEqual(o.asked, []);
    assert.equal(kept.who.name, "Darondo");
    // The full ask again, minutes later: the marks stand, nobody is asked.
    await call(e, at);
    assert.deepEqual(o.asked.filter((x) => /musicbrainz|audioscrobbler/.test(x)), [], "neither the song's facts nor the artist's story is asked for again");
  } finally { o.restore(); }
});

test("the TV page: two asks side by side, the kept one first on the screen, the full one in its place, and a line while it is on its way", () => {
  const page = renderTv({ base: `/buttons/${KEY}`, rooms: [{ name: "Den", slug: "den" }], room: { name: "Den", slug: "den" } });
  assert.ok(page.includes('song.keptAt = full + "&kept=1"; keptAsk(false);'));
  assert.ok(page.includes("fetch(full, { cache: \"no-store\" }).then(got()).then(whole)"));
  assert.ok(page.includes("if (!song.full) { song.facts = a.facts || null;"), "the kept answer never replaces the full one");
  assert.ok(page.includes("song.full = true; song.pending = false;"));
  assert.match(page, /<p class="asrc alook" role="status" hidden>Looking up this song…<\/p>/);
  assert.ok(page.includes('show(q(".alook"), !!song.pending && !song.full);'));
  assert.ok(page.includes("keptAsk(true);"), "news of a search reads the house's own records, not the open databases");
  assert.doesNotMatch(page, /whoAsk|song\.readAt/);
});

// THE PHONE'S ABOUT VIEW (the owner, the same night: "do the same for the
// phone's about view"). A press on its row fetched the whole view and showed
// nothing until the open databases had answered. Now the view from what the
// house keeps opens at once, and the bar's script puts in what the full view
// brings.
test("the phone: kept=1 is the view from the house's own records, saying it is looking a song up; afterwards it is the whole view", async () => {
  const o = outside(), e = env();
  try {
    const at = "/about?t=Legs&a=Darondo&uri=x&slug=&al=Let%20My%20People%20Go&isrc=&ms=0";
    const cold = await (await call(e, `${at}&kept=1`)).text();
    assert.deepEqual(o.asked, [], "nobody outside is asked");
    assert.match(cold, /<h2 class="nbabt">About this song<\/h2>/); assert.match(cold, /<p class="nbabs1">Legs<\/p>/);
    assert.match(cold, /<section class="nbabf" data-ab-look><p class="nbabnote" role="status">Looking up this song…<\/p><\/section>/);
    assert.doesNotMatch(cold, /Song facts/);
    assert.match(cold, /Ask Claude about this song|Ask [A-Za-z]+ about this song/, "the rest of the view is whole");
    // The full view does the lookups and never says it is looking.
    const full = await (await call(e, at)).text();
    assert.match(full, /Song facts/); assert.match(full, /From Wikipedia/); assert.doesNotMatch(full, /data-ab-look/);
    const n = o.asked.length; assert.ok(n > 0);
    // From then on the first view is the whole of it, so the script has nothing to change.
    const warm = await (await call(e, `${at}&kept=1`)).text();
    assert.equal(warm, full);
    assert.equal(o.asked.length, n);
  } finally { o.restore(); }
});

test("the phone: the kept view does not count against the hour's lookups, and a full view cut by that limit brings no facts to take the kept ones' place", async () => {
  const { songLookupAllowed } = await import("../routes.js");
  const o = outside(), e = env();
  try {
    const at = "/about?t=Legs&a=Darondo&uri=x&isrc=&ms=0";
    await call(e, at);                                   // looked up and kept
    const hour = Date.now(); let left = 0;
    while (songLookupAllowed(hour)) left += 1;           // the hour's lookups, used up
    assert.ok(left > 0);
    assert.match(await (await call(e, `${at}&kept=1`)).text(), /Song facts/, "the kept view still holds them");
    assert.doesNotMatch(await (await call(e, at)).text(), /Song facts/, "the full view, past the limit, has none");
  } finally { o.restore(); }
});

test("the phone's view marks what the script may fill in, and its script fills only that", async () => {
  const ask = askLink("claude", "Legs", "Darondo");
  const view = aboutView({ title: "Legs", artist: "Darondo", ask, looking: true,
    read: { name: "Darondo", items: [{ id: "music/2019/feb/26/darondo", kind: "feature", title: "The lost soul man", year: 2019, min: 6 }] },
    find: { slug: "darondo-legs", state: "ask", album: "" } });
  assert.match(view, /<section class="nbabr" data-ab-read>/); assert.match(view, /<section class="nbabr" data-ab-web>/);
  assert.ok(view.indexOf("data-ab-look") < view.indexOf("data-ab-read") && view.indexOf("data-ab-read") < view.indexOf("data-ab-web"), "the line stands where the facts will");
  assert.doesNotMatch(aboutView({ title: "Legs", artist: "Darondo", ask }), /data-ab-look/);
  const src = await (await import("node:fs/promises")).readFile(new URL("../programs.js", import.meta.url), "utf8");
  assert.ok(src.includes('"/about" + q + "&kept=1"'), "the kept view first");
  assert.ok(src.includes('fetch(bar.getAttribute("data-base") + "/about" + q, { cache: "no-store" })'), "the full view behind it");
  assert.ok(src.includes("if (!box.parentNode) return;"), "only while this view is the one open");
  assert.ok(src.includes('var look = box.querySelector("[data-ab-look]"); if (look) look.parentNode.removeChild(look);'), "the line goes when the answer is in, whatever it holds");
  assert.ok(src.includes("of.innerHTML === nf.innerHTML || (grown && grown.firstChild)"), "what is already shown, or opened further, stays");
  assert.ok(src.includes("wikiWire(nf);"), "More from Wikipedia works on facts that came later");
});
