// ABOUT THE ARTIST (the owner, 2026-12-30, on Fine, a new Danish act: "i
// wanted to know more about the artist but the menu option is more about this
// song ... i clicked on finding more and was expecting it to find more
// articles about the artist but it failed"; then, of the canvas "About the
// artist": "build the About Fine row and artist screen"). More has a row
// for the artist; it opens one screen with who this is, every piece the house
// holds about them from any of their songs, and a search that is the
// artist's own: by name, albums and label, with its own two weeks' rest.
import { test } from "node:test";
import assert from "node:assert/strict";

import { FIND_NOTE, artistSay, artistState, fileFind, findJobs, findNews, findSlug, findState, saveFind } from "../readfind.js";
import { readingAct, hiddenSet } from "../readindex.js";
import { renderTvArtist } from "../tvpages.js";
import { renderTv } from "../tv.js";
import { TOOLS } from "../toollist.js";
import worker from "../worker.js";
import { STORY_AGAIN_MS, STORY_WAIT_MS, storyAsk, storyForget } from "../routes.js";

function kvOf() {
  const m = new Map(), opts = new Map();
  return { m, opts, get: async (k, o) => (m.has(k) ? (o?.type === "json" ? JSON.parse(m.get(k)) : m.get(k)) : null),
    put: async (k, v, o) => { m.set(k, v); opts.set(k, o ?? null); }, delete: async (k) => { m.delete(k); },
    list: async ({ prefix, limit = 1000 }) => ({ keys: [...m.keys()].filter((k) => k.startsWith(prefix)).sort().slice(0, limit).map((name) => ({ name })) }) };
}
const envOf = (extra = {}) => ({ PROGRAMS: kvOf(), REQUEST_ROUTINE_ID: "trig_x", HOUSE_TZ: "America/Los_Angeles", ...extra });
const THING = { title: "The thing", artist: "Fine", album: "Jazz dreams" };
const MUCH = { title: "Much to say", artist: "Fine", album: "Jazz dreams" };
const piece = (n, over = {}) => ({ about: "artist", kind: "interview", lang: "en", source: `Site ${n}`, title: `A long talk, part ${n}`, url: `https://site${n}.example.org/talk/`, ...over });
const DAY = 86400_000;
const WHO = "Fine is Fine Glindvad, a singer, songwriter and producer from Copenhagen. Jazz dreams is her second album, after Rocky Top Ballads.";

function withFetch(run) {
  const real = globalThis.fetch;
  globalThis.fetch = async () => new Response("", { status: 200 });
  return run().finally(() => { globalThis.fetch = real; });
}
async function searched(env, song, items, now = Date.now(), opts = {}) {
  const { slug } = await fileFind(env, song, { now, ...opts });
  await saveFind(env, { job_id: slug, items, ...(opts.who ? { who: opts.who, who_sources: opts.who_sources } : {}) }, { now });
  return slug;
}

test("the artist's own search: a job that says so, what it may bring, and a song's old empty round does not rest it", () => withFetch(async () => {
  const env = envOf(), t0 = Date.parse("2026-12-30T20:00:00Z");
  const slug = await searched(env, THING, [piece(1, { about: "album" }), piece(2)], t0);
  // The song's own Find more came back empty: the song rests two weeks.
  await fileFind(env, THING, { now: t0 + 1000 }); await saveFind(env, { job_id: slug, items: [] }, { now: t0 + 2000 });
  assert.equal((await fileFind(env, THING, { now: t0 + 3000 })).code, "all");
  // The artist's search is another search.
  const rung = [];
  const a = await fileFind(env, THING, { now: t0 + 4000, scope: "artist", ring: async (id) => { rung.push(id); return true; } });
  assert.deepEqual([a.code, a.slug], ["more", slug]); assert.deepEqual(rung, [`reading-${slug}`]);
  assert.equal((await fileFind(env, THING, { now: t0 + 5000, scope: "artist" })).code, "already");
  const [job] = await findJobs(env, t0 + 5000);
  assert.deepEqual([job.scope, job.more, job.short_ok, job.who_wanted], ["artist", true, true, true]);
  assert.equal(job.held.length, 2);
  assert.match(FIND_NOTE, /kind review or news/);
  assert.match(FIND_NOTE, /scope: "artist"/); assert.match(FIND_NOTE, /short_ok/); assert.match(FIND_NOTE, /who_wanted/);
  assert.match(FIND_NOTE, /who this is/i);
  // A song's own job says none of it.
  const env2 = envOf(); await fileFind(env2, THING);
  const [plain] = await findJobs(env2);
  assert.deepEqual([plain.scope, plain.short_ok, plain.who_wanted], [undefined, undefined, undefined]);
}));

test("what the artist's search hands in: the pieces under the song it was asked from, and who this is, kept by artist", () => withFetch(async () => {
  const env = envOf(), t0 = Date.parse("2026-12-30T20:00:00Z");
  const much = await searched(env, MUCH, [piece(1, { about: "song", title: "Album Review: Fine, ‘Jazz dreams’", source: "Our Culture" })], t0);
  const thing = await searched(env, THING, [piece(2, { about: "album" }), piece(3)], t0 + 1000);
  const { slug } = await fileFind(env, THING, { now: t0 + 2000, scope: "artist" });
  const out = await saveFind(env, { job_id: slug, items: [piece(4, { about: "album", kind: "feature" })], who: WHO, who_sources: ["Talkhouse", "Our Culture"] }, { now: t0 + 3000 });
  assert.deepEqual([out.ok, out.kept, out.who], [true, 1, "kept"]);
  const art = await artistState(env, THING, { now: t0 + 4000 });
  assert.deepEqual([art.name, art.state, art.n], ["Fine", "ask", 4]);
  assert.deepEqual(art.who, { text: WHO, sources: ["Talkhouse", "Our Culture"] });
  // The artist's pieces first, then the albums', then a song's, each by the place it is kept at.
  assert.deepEqual(art.pieces.map((p) => [p.slug, p.ix, p.about]), [[thing, 1, "artist"], [thing, 0, "album"], [thing, 2, "album"], [much, 0, "song"]]);
  assert.equal(art.pieces[0].line, "About the artist · Interview · Site 3");
  assert.equal(art.pieces[3].line, "About “Much to say” · Interview · Our Culture", "a song's piece names its song");
  // Opened from the other song it is the same list.
  assert.deepEqual((await artistState(env, MUCH, { now: t0 + 4000 })).pieces.map((p) => p.url).sort(), art.pieces.map((p) => p.url).sort());
  // The next job is not asked for who this is again.
  const next = await fileFind(env, MUCH, { now: t0 + 5000, scope: "artist" });
  const [job] = await findJobs(env, t0 + 5000);
  assert.deepEqual([job.scope, job.who_wanted, job.short_ok, job.held.length], ["artist", undefined, true, 4], "under five held: shorter pieces count");
  // With five held, the bar is the usual one.
  await saveFind(env, { job_id: next.slug, items: [piece(5, { kind: "news" })] }, { now: t0 + 5500 });
  await fileFind(env, MUCH, { now: t0 + 5600, scope: "artist" });
  assert.equal((await findJobs(env, t0 + 5600))[0].short_ok, undefined);
  await saveFind(env, { job_id: next.slug, items: [piece(6, { kind: "review", about: "album" })] }, { now: t0 + 5700 });
  // A piece removed on the Shelf is not shown.
  assert.equal(await readingAct(env, { act: "remove", pk: "w:https://site3.example.org/talk/" }), "removed");
  const less = await artistState(env, THING, { now: t0 + 6000, hidden: await hiddenSet(env) });
  assert.deepEqual([less.n, less.pieces.some((p) => /site3/.test(p.url))], [5, false]);
  assert.deepEqual(less.pieces.filter((p) => /site[56]/.test(p.url)).map((p) => p.line).sort(), ["About the album · Review · Site 6", "About the artist · News · Site 5"]);
}));

test("an artist's search that brings nothing: said, rests two weeks by artist, and who this is still kept", () => withFetch(async () => {
  const env = envOf(), t0 = Date.parse("2026-12-30T20:00:00Z");
  await searched(env, THING, [piece(1)], t0);
  const { slug } = await fileFind(env, THING, { now: t0 + 1000, scope: "artist" });
  assert.equal((await artistState(env, MUCH, { now: t0 + 1500 })).state, "asked", "asked from any of their songs");
  const out = await saveFind(env, { job_id: slug, items: [], who: WHO }, { now: t0 + 2000 });
  assert.deepEqual([out.ok, out.kept, out.who], [true, 0, "kept"]);
  const art = await artistState(env, THING, { now: t0 + 3000 });
  assert.deepEqual([art.state, art.until, art.n], ["rest", t0 + 2000 + 14 * DAY, 1]);
  assert.equal(art.who.text, WHO); assert.deepEqual(art.who.sources, []);
  assert.equal((await fileFind(env, THING, { now: t0 + 4000, scope: "artist" })).code, "rest");
  assert.equal((await fileFind(env, MUCH, { now: t0 + 4000, scope: "artist" })).code, "rest", "by artist, whatever song it is asked from");
  // Two weeks on it may be asked again, and a round that brings pieces ends the rest.
  const later = t0 + 15 * DAY;
  assert.equal((await artistState(env, THING, { now: later })).state, "ask");
  const again = await fileFind(env, THING, { now: later, scope: "artist" });
  assert.equal(again.code, "more");
  await saveFind(env, { job_id: again.slug, items: [piece(5)] }, { now: later + 1000 });
  const after = await artistState(env, THING, { now: later + 2000 });
  assert.deepEqual([after.state, after.n, after.who.text], ["ask", 2, WHO], "who this is stays");
}));

test("a song never searched: the artist's search is its first, and a house with no curator offers none", () => withFetch(async () => {
  const env = envOf();
  const first = await artistState(env, THING);
  assert.deepEqual([first.state, first.n, first.who, first.pieces.length], ["ask", 0, null, 0]);
  const a = await fileFind(env, THING, { scope: "artist" });
  assert.equal(a.code, "asked");
  const [job] = await findJobs(env);
  assert.deepEqual([job.scope, job.more, job.short_ok, job.who_wanted], ["artist", undefined, true, true]);
  await saveFind(env, { job_id: a.slug, items: [piece(1, { about: "album" })] });
  assert.equal((await findState(env, THING)).items.length, 1, "kept as the song's own search");
  const quiet = { PROGRAMS: env.PROGRAMS };
  assert.equal((await artistState(quiet, THING)).state, "none");
  assert.equal((await fileFind(quiet, THING, { scope: "artist" })).code, "no-curator");
  assert.equal(await artistState(env, { title: "x", artist: "" }), null);
}));

test("who this is: plain bounded words, only from an artist's search", () => withFetch(async () => {
  const env = envOf();
  // A song's own search cannot leave one.
  const slug = await searched(env, THING, [piece(1)], Date.now(), { who: WHO });
  assert.equal((await artistState(env, THING)).who, null);
  const run = async (who, who_sources) => {
    const e = envOf(); const j = await fileFind(e, THING, { scope: "artist" });
    const out = await saveFind(e, { job_id: j.slug, items: [piece(1)], who, who_sources });
    return { out, who: (await artistState(e, THING)).who };
  };
  const tagged = await run(`<b>Fine</b> is a singer from <script>x</script> Copenhagen, with two albums on the Escho label so far.\u0000`, ["  Talkhouse  ", "", "x".repeat(200), "A", "B", "C"]);
  assert.doesNotMatch(tagged.who.text, /[<>\u0000]/); assert.equal(tagged.who.sources.length, 3); assert.ok(tagged.who.sources.every((s) => s.length <= 60));
  const short = await run("A singer.");
  assert.equal(short.who, null); assert.match(short.out.who, /left out/);
  const long = await run(`${"Fine is a singer from Copenhagen. ".repeat(30)}`);
  assert.ok(long.who.text.length <= 400); assert.match(long.who.text, /\.$/);
  assert.equal((await run(undefined)).out.who, undefined);
  assert.ok(slug);
}));

test("save_reading takes who and its sources, and says what they are for", () => {
  const t = TOOLS.find((x) => x.name === "save_reading");
  assert.equal(t.inputSchema.properties.who.type, "string");
  assert.equal(t.inputSchema.properties.who_sources.type, "array");
  assert.match(t.description, /who_wanted/);
  assert.deepEqual(t.inputSchema.required, ["job_id", "items"]);
});

test("the artist's screen: who this is, every piece by its place, the button, the wait, and nothing new said plainly", () => {
  const room = { name: "Den", slug: "den" };
  const p = (n, over = {}) => ({ ...piece(n), slug: "fine-the-thing", ix: n, line: `About the artist · Interview · Site ${n}`, ...over });
  const args = { base: "/buttons/k", room, name: "Fine", song: THING, songQ: "a=Fine&t=The%20thing&al=Jazz%20dreams", items: [] };
  const page = renderTvArtist({ ...args, art: { name: "Fine", state: "ask", n: 2, who: { text: WHO, sources: ["Talkhouse", "Our Culture"] },
    pieces: [p(1), p(2, { slug: "fine-much-to-say", ix: 0 })] } });
  assert.match(page, /<h1>About Fine<\/h1>/);
  assert.match(page, /Who this is · the curator’s words, from Talkhouse and Our Culture/);
  assert.match(page, /<p class="rwho">Fine is Fine Glindvad/);
  assert.match(page, /tv\/artist\?room=den&amp;a=Fine&amp;t=The%20thing&amp;al=Jazz%20dreams&amp;s=fine-the-thing&amp;x=1"/);
  assert.match(page, /&amp;s=fine-much-to-say&amp;x=0"/);
  assert.match(page, /<form class="rask" method="post" action="\/buttons\/k\/readfind">[\s\S]*name="scope" value="artist"[\s\S]*>Find more about Fine<\/button>/);
  assert.doesNotMatch(page, /<a [^>]*href="https:/, "the TV never links out");
  assert.match(page, /family=Newsreader/);
  // Searching: the page looks again by itself.
  const wait = renderTvArtist({ ...args, art: { name: "Fine", state: "asked", n: 1, who: null, pieces: [p(1)] } });
  assert.match(wait, /data-wait>The curator is searching for more about Fine\./); assert.doesNotMatch(wait, /<form/);
  // Nothing new: in plain words, with how many there are and when to ask again.
  const rest = renderTvArtist({ ...args, art: { name: "Fine", state: "rest", n: 3, who: null, pieces: [p(1), p(2), p(3)] }, until: "January 13" });
  assert.match(rest, /The curator looked again and found nothing new\. That is all there is about Fine for now: 3 pieces\./);
  assert.match(rest, /You can ask again from January 13\./); assert.doesNotMatch(rest, /<form/);
  const bare = renderTvArtist({ ...args, art: { name: "Fine", state: "rest", n: 0, who: null, pieces: [] }, until: "January 13" });
  assert.match(bare, /searched the web and found nothing worth listing about Fine/);
  // Nothing yet: the first search is offered, in other words.
  const first = renderTvArtist({ ...args, art: { name: "Fine", state: "ask", n: 0, who: null, pieces: [] } });
  assert.match(first, />Find articles about Fine<\/button>/); assert.doesNotMatch(first, /Who this is/);
  // An act with a story of its own leads with it, under whose words they are.
  const known = renderTvArtist({ ...args, name: "Talk Talk", art: { name: "Talk Talk", state: "ask", n: 1, who: { text: WHO, sources: [] }, pieces: [p(1)] },
    story: { name: "Talk Talk", from: "wikipedia", text: "Talk Talk were an English band formed in 1981. ".repeat(30) },
    items: [{ id: "music/2019/feb/26/mark-hollis", kind: "obituary", title: "Mark Hollis obituary", year: 2019, min: 6 }] });
  assert.match(known, /About Talk Talk, from Wikipedia/); assert.doesNotMatch(known, /the curator’s words/);
  assert.ok(known.match(/<p class="rwho">([^<]*)</)[1].length <= 620, "an opening, not the whole article");
  assert.match(known, /Read here on the TV[\s\S]*&amp;id=music%2F2019%2Ffeb%2F26%2Fmark-hollis"[\s\S]*To read · opens on your phone/);
  // Words from the open web are drawn as text.
  const odd = renderTvArtist({ ...args, name: `F<i>ne"`, art: { name: `F<i>ne"`, state: "ask", n: 1, who: { text: `<img src=x onerror=1> ${WHO}`, sources: [`<b>x`] }, pieces: [p(1, { title: `<script>1</script>` })] } });
  assert.doesNotMatch(odd, /<img src=x|<script>1|<b>x|<i>ne/);
  assert.equal(artistSay("more", "Fine"), "Asked. The curator is searching for more about Fine: a few minutes, then it is here.");
  assert.equal(artistSay("rest", "Fine"), ""); assert.match(artistSay("cap", "Fine"), /twelve/);
});

const KEY = "abcdefabcdefabcdefabcdef";
function house() {
  return Object.assign(envOf(), { PROGRAM_LIBRARY_KEY: KEY, ROOM_DEVICES: JSON.stringify(["Den"]), PROGRAM_BASE_URL: "https://x.test" });
}
const call = (e, path, init) => worker.fetch(new Request(`https://x.test/buttons/${KEY}${path}`, init), e, { waitUntil() {} });

test("through the house: the song's answer counts for the row, the screen opens, the press asks, a piece opens as a code", () => withFetch(async () => {
  const e = house();
  const much = await searched(e, MUCH, [piece(1, { about: "song" })]);
  const thing = await searched(e, THING, [piece(2, { about: "album" }), piece(3)]);
  // The row is asked by itself, from the house's own records; the song's own
  // answer no longer carries it (2026-12-30: the row waited for the facts).
  const song = await (await call(e, "/tv/song?uri=x&t=The%20thing&a=Fine&al=Jazz%20dreams")).json();
  assert.equal("who" in song, false);
  assert.equal(song.find.n, 2, "the song's own count is as it was");
  assert.deepEqual(await (await call(e, "/tv/song?uri=x&t=The%20thing&a=Fine&al=Jazz%20dreams&who=1")).json(), { who: { name: "Fine", n: 3, note: false, ask: true } });
  const at = "/tv/artist?room=den&a=Fine&t=The%20thing&al=Jazz%20dreams";
  const page = await (await call(e, at)).text();
  assert.match(page, /<h1>About Fine<\/h1>/); assert.match(page, />Find more about Fine<\/button>/);
  assert.equal(page.match(/class="ritem rweb"/g).length, 3);
  assert.match(page, new RegExp(`&amp;s=${much}&amp;x=0"`));
  // The press: a job for the artist, and back to the screen, which waits.
  const body = new URLSearchParams({ t: "The thing", a: "Fine", al: "Jazz dreams", room: "den", scope: "artist" });
  const pressed = await call(e, "/readfind", { method: "POST", body, redirect: "manual" });
  assert.equal(pressed.headers.get("location"), `/buttons/${KEY}/tv/artist?room=den&a=Fine&t=The%20thing&al=Jazz%20dreams&fc=more`);
  assert.equal((await findJobs(e))[0].scope, "artist");
  const waiting = await (await call(e, `${at}&fc=more`)).text();
  assert.match(waiting, /role="status">Asked\. The curator is searching for more about Fine/); assert.match(waiting, /data-wait>/);
  // It comes back with who this is: the screen and the row say so.
  await saveFind(e, { job_id: thing, items: [], who: WHO, who_sources: ["Talkhouse"] });
  const back = await (await call(e, at)).text();
  assert.match(back, /Who this is · the curator’s words, from Talkhouse/); assert.match(back, /That is all there is about Fine for now: 3 pieces\./);
  assert.match(back, /You can ask again from [A-Z][a-z]+ \d+\./);
  assert.deepEqual((await (await call(e, "/tv/song?uri=x&t=Much%20to%20say&a=Fine&al=Jazz%20dreams&who=1")).json()).who, { name: "Fine", n: 3, note: true, ask: true });
  assert.equal((await findNews(e)).scope, "artist");
  // A piece opens as a code, and comes back to this screen.
  const code = await (await call(e, `${at}&s=${thing}&x=1`)).text();
  assert.match(code, /Read it on your phone/); assert.match(code, /tv\/artist\?room=den&amp;a=Fine/);
  assert.equal((await call(e, `${at}&s=${thing}&x=9`, { redirect: "manual" })).headers.get("location"), `/buttons/${KEY}${at}`);
  // A press while it rests is answered on the screen, and files nothing.
  const rest = await call(e, "/readfind", { method: "POST", body, redirect: "manual" });
  assert.match(rest.headers.get("location"), /&fc=rest$/); assert.equal((await findJobs(e)).length, 0);
  // No artist: back to the song.
  assert.equal((await call(e, "/tv/artist?room=den&a=&t=x", { redirect: "manual" })).status, 303);
}));

// THE SPEED OF IT (the owner, 2026-12-30, the night it went live: "it got me
// 7 peices to read but clicking on the link was very very slow. also when i
// go back to the menu it shows about this osng but the about fine and play
// the album show up quite a bit later"). Measured on the preview with
// MusicBrainz busy, as it was that night from this network: the screen took
// 5.5 s on every open (13.5 s once), the row 5 to 10 s on every load of the
// page. An unanswered lookup keeps nothing, so each open asked again.
test("a story asked for behind the screen: once, kept for the next open, and not asked again for ten minutes", () => withFetch(async () => {
  storyForget();
  const e = envOf({ ARTIST_LOOKUP: "off" }), waited = [], ctx = { waitUntil: (p) => waited.push(p) };
  const first = storyAsk(e, "Fine", "The thing", ctx, 1000);
  assert.ok(first instanceof Promise); assert.equal(waited.length, 1, "the house finishes it after the screen is answered");
  assert.equal(await first, null);
  assert.equal(storyAsk(e, "Fine", "The thing", ctx, 1000 + STORY_AGAIN_MS - 1), null);
  assert.equal(storyAsk(e, "fine", "THE THING", ctx, 2000), null, "the same act and song, however written");
  assert.ok(storyAsk(e, "Fine", "Much to say", ctx, 2000), "another song of a name several acts share is its own");
  assert.ok(storyAsk(e, "Fine", "The thing", ctx, 1000 + STORY_AGAIN_MS), "and again after ten minutes");
  assert.equal(waited.length, 3);
  await Promise.all(waited); storyForget();
}));

test("the artist's screen does not wait on a busy source: at once with the curator's words, a moment without, at once the next time", async () => {
  storyForget();
  const real = globalThis.fetch, SLOW = STORY_WAIT_MS + 700;
  let asked = 0, slow = false;
  // Last.fm, busy: each ask takes longer than the screen will wait, then fails.
  globalThis.fetch = async () => {
    if (!slow) return new Response("", { status: 200 });
    asked += 1; await new Promise((r) => setTimeout(r, SLOW)); return new Response("busy", { status: 503 });
  };
  const waited = [];
  const open = async (e, path) => { const t = Date.now(); const r = await worker.fetch(new Request(`https://x.test/buttons/${KEY}${path}`), e, { waitUntil: (p) => waited.push(p) }); return { ms: Date.now() - t, page: await r.text() }; };
  try {
    const mk = () => Object.assign(house(), { ARTIST_LOOKUP: "off", LASTFM_KEY: "k".repeat(32) });
    // Two houses, so the two cases wait side by side. One holds the curator's words for Fine; the other knows Talk Talk by a piece only.
    const told = mk(), bare = mk();
    await searched(told, THING, [piece(1)], Date.now(), { scope: "artist", who: WHO });
    await searched(bare, { title: "Happiness Is Easy", artist: "Talk Talk", album: "The Colour of Spring" }, [piece(2)]);
    slow = true;
    const [a, b] = await Promise.all([
      open(told, "/tv/artist?room=den&a=Fine&t=The%20thing&al=Jazz%20dreams"),
      open(bare, "/tv/artist?room=den&a=Talk%20Talk&t=Happiness%20Is%20Easy&al=The%20Colour%20of%20Spring")]);
    assert.match(a.page, /Who this is · the curator’s words/); assert.ok(a.ms < 1500, `with the curator's words it opens at once (${a.ms} ms)`);
    assert.match(b.page, /<h1>About Talk Talk<\/h1>/); assert.doesNotMatch(b.page, /class="rwho"/);
    assert.ok(b.ms >= STORY_WAIT_MS - 200 && b.ms < SLOW, `without, it waits ${STORY_WAIT_MS} ms at most (${b.ms} ms)`);
    assert.equal(asked, 2, "each lookup carries on behind its screen"); assert.ok(waited.length >= 2, "and the house is told to finish them");
    await Promise.all(waited);
    // Nothing was kept (the source never answered), and the next open asks nobody.
    const again = await open(bare, "/tv/artist?room=den&a=Talk%20Talk&t=Happiness%20Is%20Easy&al=The%20Colour%20of%20Spring");
    assert.ok(again.ms < 1500, `the next open is at once (${again.ms} ms)`); assert.equal(asked, 2);
  } finally { await Promise.all(waited); globalThis.fetch = real; storyForget(); }
});

test("the artist's row is answered from the house's own records, with nobody outside asked", async () => {
  const real = globalThis.fetch; let outside = 0;
  globalThis.fetch = async () => new Response("", { status: 200 });
  try {
    const e = Object.assign(house(), { LASTFM_KEY: "k".repeat(32) });
    await searched(e, THING, [piece(1)], Date.now(), { scope: "artist", who: WHO });
    globalThis.fetch = async () => { outside += 1; return new Response("busy", { status: 503 }); };
    assert.deepEqual(await (await call(e, "/tv/song?uri=x&t=The%20thing&a=Fine&al=Jazz%20dreams&who=1")).json(), { who: { name: "Fine", n: 1, note: true, ask: true } });
    assert.equal(outside, 0);
    // An act with nothing kept and no curator still has its name: the page adds the Guardian's count and decides.
    const none = Object.assign(house(), { REQUEST_ROUTINE_ID: "" });
    assert.deepEqual(await (await call(none, "/tv/song?uri=x&t=Song&a=Nobody%20Yet&who=1")).json(), { who: { name: "Nobody Yet", n: 0, note: false, ask: false } });
    assert.deepEqual(await (await call(e, "/tv/song?uri=x&t=&a=&who=1")).json(), { who: null });
    assert.equal(outside, 0);
  } finally { globalThis.fetch = real; }
});

test("the TV page: the row is asked by itself, the menu is noted on the way out and put back on the way in", () => {
  const page = renderTv({ base: `/buttons/${KEY}`, rooms: [{ name: "Den", slug: "den" }], room: { name: "Den", slug: "den" } });
  assert.ok(page.includes('full + "&kept=1"'), "its own ask, with what else the house keeps (song-kept.test.js)");
  assert.ok(page.includes('sessionStorage.setItem("tv:menu"'), "noted on a press of the row");
  assert.ok(page.includes('sessionStorage.getItem("tv:menu")') && page.includes('sessionStorage.removeItem("tv:menu")'), "read once");
  assert.ok(page.includes("left.key === key"), "only for the same song");
  assert.ok(page.includes("v=more"), "back to the menu");
  assert.ok(page.includes("if (news && news.at !== was && !fresh) readAgain();"), "the first look's news does not ask about the song a second time");
  assert.doesNotMatch(page.match(/song\.facts = a\.facts[^\n]*/)[0], /song\.who/, "the facts' answer leaves the row alone");
  const artist = renderTvArtist({ base: `/buttons/${KEY}`, room: { name: "Den", slug: "den" }, name: "Fine", songQ: "a=Fine&t=The%20thing", art: { name: "Fine", state: "ask", n: 0, who: null, pieces: [] } });
  assert.match(artist, /href="\/buttons\/[a-f]+\/tv\?room=den&amp;v=more"/);
});

test("the TV page: More has the artist's row, filled from the song's answer", () => {
  const page = renderTv({ base: `/buttons/${KEY}`, rooms: [{ name: "Den", slug: "den" }], room: { name: "Den", slug: "den" } });
  assert.match(page, /<a class="orow owho" data-f="o-who" href="#" hidden><b><\/b><small><\/small><\/a>/);
  const rows = [...page.matchAll(/class="orow (o[a-z]+)"/g)].map((m) => m[1]);
  assert.deepEqual(rows.slice(0, 2), ["oabout", "owho"], "under About this song");
  assert.ok(page.includes('"/tv/artist?room="'), "the row opens the artist's screen");
  assert.ok(page.includes('"About " + w.name'));
  assert.ok(page.includes("song.who = a.who || null"), "kept with the song's answer");
});
