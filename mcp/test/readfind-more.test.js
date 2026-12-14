// FIND MORE, AFTER THE FIRST FIVE (readfind.js; the owner, 2026-12-08: "we
// should be able to add more after the first 5 are found", then "one button,
// build it"): a song with pieces may be searched again; the curator is told
// what the house holds about the artist; the new pieces go under the old
// ones; and another song of the artist shows what is held about them.
import { test } from "node:test";
import assert from "node:assert/strict";

import { FIND_NOTE, FIND_SAY, FIND_SONG_MAX, fileFind, findItem, findJobs, findNews, findSlug, findState, saveFind } from "../readfind.js";
import { readingAct } from "../readindex.js";
import { aboutView, askLink } from "../about.js";
import { renderTvRead } from "../tvpages.js";
import worker from "../worker.js";

function kvOf() {
  const m = new Map(), opts = new Map();
  return { m, opts, get: async (k, o) => (m.has(k) ? (o?.type === "json" ? JSON.parse(m.get(k)) : m.get(k)) : null),
    put: async (k, v, o) => { m.set(k, v); opts.set(k, o ?? null); }, delete: async (k) => { m.delete(k); },
    list: async ({ prefix, limit = 1000 }) => ({ keys: [...m.keys()].filter((k) => k.startsWith(prefix)).sort().slice(0, limit).map((name) => ({ name })) }) };
}
const envOf = (extra = {}) => ({ PROGRAMS: kvOf(), REQUEST_ROUTINE_ID: "trig_x", HOUSE_TZ: "America/Los_Angeles", ...extra });
const SONG = { title: "October", artist: "Okonski", album: "Magnolia" };
const OTHER = { title: "Sunday", artist: "Okonski", album: "Magnolia (Deluxe Edition)" };
const piece = (n, over = {}) => ({ about: "artist", kind: "interview", lang: "en", source: `Site ${n}`, title: `A long talk, part ${n}`, url: `https://site${n}.example.org/talk/`, ...over });
const DAY = 86400_000;

function withFetch(run) {
  const real = globalThis.fetch;
  globalThis.fetch = async () => new Response("", { status: 200 });
  return run().finally(() => { globalThis.fetch = real; });
}
// A first search, handed in.
async function searched(env, song, items, now = Date.now()) {
  const { slug } = await fileFind(env, song, { now });
  await saveFind(env, { job_id: slug, items }, { now });
  return slug;
}

test("a song with pieces may be asked for more: one job that says so and lists what is held, not filed twice", () => withFetch(async () => {
  const env = envOf(), rung = [];
  const slug = await searched(env, SONG, [piece(1, { about: "song" }), piece(2)]);
  assert.equal((await findState(env, SONG)).more, "ask");
  const a = await fileFind(env, SONG, { ring: async (id) => { rung.push(id); return true; } });
  assert.equal(a.code, "more"); assert.deepEqual(rung, [`reading-${slug}`]);
  assert.match(FIND_SAY.more, /searching for more/);
  assert.equal((await fileFind(env, SONG)).code, "already");
  const st = await findState(env, SONG);
  assert.deepEqual([st.state, st.more, st.items.length], ["found", "asked", 2], "the pieces stay while more is searched for");
  const [job] = await findJobs(env);
  assert.equal(job.more, true);
  assert.deepEqual(job.held, [{ title: "A long talk, part 1", source: "Site 1", url: "https://site1.example.org/talk/" },
    { title: "A long talk, part 2", source: "Site 2", url: "https://site2.example.org/talk/" }]);
  assert.match(FIND_NOTE, /held/); assert.match(FIND_NOTE, /more: true/); assert.match(FIND_NOTE, /Do not lower the bar/);
  // A house with no curator offers no more, and says nothing of it.
  const quiet = { PROGRAMS: env.PROGRAMS };
  await env.PROGRAMS.delete(`readjob:${slug}`);
  assert.equal((await findState(quiet, SONG)).more, undefined);
}));

test("more is added under the song's pieces: no place moves, and what the house holds is not kept twice", () => withFetch(async () => {
  const env = envOf();
  const slug = await searched(env, SONG, [piece(2), piece(1, { about: "song" })]);
  const before = (await findState(env, SONG)).items.map((p) => p.url);
  assert.deepEqual(before, ["https://site1.example.org/talk/", "https://site2.example.org/talk/"], "the song's own first");
  await fileFind(env, SONG);
  const out = await saveFind(env, { job_id: slug, items: [
    piece(3), piece(4, { about: "song" }),
    piece(1, { url: "https://www.site1.example.org/talk" }),                       // held, at another spelling of its address
    piece(2, { url: "https://site2.example.org/reprints/the-same-talk/" }),       // held, by its site and title
  ] });
  assert.deepEqual([out.ok, out.kept, out.held], [true, 2, 2]); assert.match(out.note, /Added under/);
  const st = await findState(env, SONG);
  assert.deepEqual(st.items.map((p) => p.url), [...before, "https://site4.example.org/talk/", "https://site3.example.org/talk/"]);
  assert.equal(st.more, "ask");
  assert.equal((await findItem(env, slug, 3)).url, "https://site3.example.org/talk/");
  assert.equal((await findNews(env, Date.now() + 11_000)).n, 2, "the dot counts what is new");
  assert.deepEqual(await findJobs(env), []);
  // Every piece handed in is one the house holds: the job stays open.
  await fileFind(env, SONG);
  const again = await saveFind(env, { job_id: slug, items: [piece(3), piece(4)] });
  assert.deepEqual([again.ok, again.held], [false, 2]); assert.match(again.note, /holds already/); assert.match(again.note, /still open/);
  assert.equal((await findState(env, SONG)).more, "asked");
}));

test("a search for more that brings nothing is said, rests two weeks, and keeps the pieces no longer than they were kept for", () => withFetch(async () => {
  const env = envOf(), t0 = Date.parse("2026-12-01T12:00:00Z");
  const slug = await searched(env, SONG, [piece(1), piece(2)], t0);
  await fileFind(env, SONG, { now: t0 + DAY });
  const out = await saveFind(env, { job_id: slug, items: [] }, { now: t0 + DAY });
  assert.deepEqual([out.ok, out.kept], [true, 0]); assert.match(out.note, /nothing more/);
  const st = await findState(env, SONG, t0 + DAY);
  assert.deepEqual([st.state, st.items.length, st.more], ["found", 2, "all"]);
  assert.equal((await fileFind(env, SONG, { now: t0 + 2 * DAY })).code, "all"); assert.match(FIND_SAY.all, /That is all/);
  assert.equal(env.PROGRAMS.opts.get(`readfound:${slug}`).expiration, Math.floor(t0 / 1000) + 180 * 86400, "from the first search, not from this one");
  assert.equal((await findNews(env, t0 + DAY + 11_000)).n, 0);
  assert.equal((await findState(env, SONG, t0 + 16 * DAY)).more, "ask", "and may be asked again after two weeks");
  assert.equal((await fileFind(env, SONG, { now: t0 + 16 * DAY })).code, "more");
  // New pieces after that: the rest is over.
  await saveFind(env, { job_id: slug, items: [piece(3)] }, { now: t0 + 16 * DAY });
  const rec = JSON.parse(env.PROGRAMS.m.get(`readfound:${slug}`));
  assert.equal(rec.more_none_at, undefined); assert.equal(rec.items.length, 3);
}));

test("fifteen pieces a song at most: the rest of a round is left, and then no more is asked", () => withFetch(async () => {
  const env = envOf();
  const slug = await searched(env, SONG, [1, 2, 3, 4, 5].map((n) => piece(n)));
  for (const from of [6, 11]) { await fileFind(env, SONG); await saveFind(env, { job_id: slug, items: [0, 1, 2, 3, 4, 5].map((i) => piece(from + i)) }); }
  const st = await findState(env, SONG);
  assert.equal(FIND_SONG_MAX, 15);
  assert.deepEqual([st.items.length, st.more], [15, "full"]);
  assert.equal((await fileFind(env, SONG)).code, "all");
  assert.equal((await findItem(env, slug, 14)).url, "https://site15.example.org/talk/");
  assert.equal(await findItem(env, slug, 15), null);
}));

test("another song of the artist: its view shows what is held about them, its search is told, and a repeat is dropped", () => withFetch(async () => {
  const env = envOf();
  const first = await searched(env, SONG, [piece(1, { about: "song" }), piece(2, { about: "album" }), piece(3)]);
  // Nothing searched for the other song yet: the artist's piece and, the album being the same one, the album's.
  const st = await findState(env, OTHER);
  assert.equal(st.state, "ask");
  assert.deepEqual(st.also.map((p) => [p.url, p.slug, p.ix]), [["https://site2.example.org/talk/", first, 1], ["https://site3.example.org/talk/", first, 2]]);
  assert.deepEqual((await findState(env, { title: "Elsewhere", artist: "Okonski", album: "Another Record" })).also.map((p) => p.ix), [2], "another album: the artist's piece only");
  assert.equal((await findState(env, { title: "October", artist: "Someone Else" })).also, undefined);
  // A house with no curator still shows them, with nothing to press.
  assert.deepEqual((({ state, also }) => [state, also.length])(await findState({ PROGRAMS: env.PROGRAMS }, OTHER)), ["also", 2]);
  // Its own first search is told what is held, and the house drops a repeat.
  const { slug, code } = await fileFind(env, OTHER);
  assert.equal(code, "asked");
  const [job] = await findJobs(env);
  assert.equal(job.more, undefined); assert.equal(job.held.length, 3);
  const out = await saveFind(env, { job_id: slug, items: [piece(3), piece(7, { about: "song" })] });
  assert.deepEqual([out.kept, out.held], [1, 1]);
  const got = await findState(env, OTHER);
  assert.deepEqual(got.items.map((p) => p.url), ["https://site7.example.org/talk/"]);
  assert.equal(got.also.length, 2);
  // The first song's search removed on the Shelf: nothing of it is shown or held any more.
  assert.equal(await readingAct(env, { act: "unsearch", slug: first }), "unsearched");
  assert.equal((await findState(env, OTHER)).also, undefined);
}));

test("the phone's view: Find more under the pieces, the wait, that is all, and the artist's other pieces before a first search", () => {
  const ask = askLink("claude", "October", "Okonski");
  const it = (n, over = {}) => ({ ...piece(n), line: `About the artist · Interview · Site ${n}`, ...over });
  const view = (find) => aboutView({ title: "October", artist: "Okonski", ask, find: { slug: "okonski-october", album: "Magnolia", ...find } });
  const more = view({ state: "found", more: "ask", items: [it(1)] });
  assert.match(more, /site1\.example\.org[\s\S]*<button type="button" class="nbabfind" data-readfind data-t="October" data-a="Okonski" data-al="Magnolia">Find more<\/button>/);
  assert.match(view({ state: "found", more: "asked", items: [it(1)] }), /searching for more/);
  assert.match(view({ state: "found", more: "all", items: [it(1)] }), /That is all the curator found/);
  assert.doesNotMatch(view({ state: "found", more: "all", items: [it(1)] }), /data-readfind/);
  assert.doesNotMatch(view({ state: "found", items: [it(1)] }), /data-readfind|That is all/, "a house with no curator");
  const also = view({ state: "ask", also: [it(3, { slug: "okonski-sunday", ix: 2 })] });
  assert.match(also, /site3\.example\.org[\s\S]*>Find articles and interviews<\/button>/);
  assert.equal(also.match(/More on the web/g).length, 1);
  assert.match(view({ state: "also", also: [it(3)] }), /site3\.example\.org/);
  assert.doesNotMatch(view({ state: "also", also: [it(3)] }), /data-readfind/);
});

test("the TV's list: another song's piece opens by its own place, Find more is a form, the wait looks again", () => {
  const room = { name: "Den", slug: "den" }, song = { title: "October", artist: "Okonski", album: "Magnolia" };
  const args = { base: "/buttons/k", room, name: "Okonski", items: [], song, songQ: "a=Okonski&t=October&al=Magnolia" };
  const it = (n, over = {}) => ({ ...piece(n), line: `About the artist · Interview · Site ${n}`, ...over });
  const page = renderTvRead({ ...args, find: { slug: "okonski-october", state: "found", more: "ask", items: [it(1, { ix: 0 })], also: [it(3, { slug: "okonski-sunday", ix: 2 })] } });
  assert.match(page, /&amp;s=okonski-october&amp;x=0"/); assert.match(page, /&amp;s=okonski-sunday&amp;x=2"/);
  assert.match(page, /<form class="rask" method="post" action="\/buttons\/k\/readfind">[\s\S]*>Find more<\/button>/);
  assert.equal(page.match(/On other sites/g).length, 1);
  assert.doesNotMatch(page, /<a [^>]*href="https:/, "the TV never links out");
  assert.match(renderTvRead({ ...args, find: { slug: "okonski-october", state: "found", more: "asked", items: [it(1)] } }), /data-wait>The curator is searching for more about “October”/);
  const all = renderTvRead({ ...args, find: { slug: "okonski-october", state: "found", more: "all", items: [it(1)] } });
  assert.match(all, /That is all the curator found/); assert.doesNotMatch(all, /<form/);
  const before = renderTvRead({ ...args, find: { slug: "okonski-october", state: "ask", also: [it(3, { slug: "okonski-sunday", ix: 2 })] } });
  assert.match(before, /&amp;s=okonski-sunday&amp;x=2"[\s\S]*>Find articles and interviews<\/button>/);
});

// FROM THE REVIEW OF THE FIRST BUILD (an Opus reviewer, 2026-12-08).
test("the store not answering on a search for more keeps the song's pieces and leaves the job open", () => withFetch(async () => {
  const env = envOf();
  const slug = await searched(env, SONG, [1, 2, 3].map((n) => piece(n)));
  await fileFind(env, SONG);
  const get = env.PROGRAMS.get;
  env.PROGRAMS.get = async (k, o) => { if (k === `readfound:${slug}`) throw new Error("the store is away"); return get(k, o); };
  await assert.rejects(() => saveFind(env, { job_id: slug, items: [piece(9)] }), /could not read[\s\S]*still open/);
  env.PROGRAMS.get = get;
  const st = await findState(env, SONG);
  assert.deepEqual([st.items.length, st.more, st.items[0].url], [3, "asked", "https://site1.example.org/talk/"]);
  assert.equal((await saveFind(env, { job_id: slug, items: [piece(9)] })).kept, 1);
  assert.equal((await findState(env, SONG)).items.length, 4);
}));

test("held pieces handed in first do not crowd out the new ones, and what is said of the rest is true", () => withFetch(async () => {
  const env = envOf();
  const slug = await searched(env, SONG, [1, 2, 3, 4].map((n) => piece(n)));
  await fileFind(env, SONG);
  const out = await saveFind(env, { job_id: slug, items: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => piece(n)) });
  assert.deepEqual([out.kept, out.held, out.left_out, out.over], [4, 4, undefined, undefined]);
  assert.equal((await findState(env, SONG)).items.length, 8);
  // Only held ones: the job stays, and nothing is said of bad addresses.
  await fileFind(env, SONG);
  const none = await saveFind(env, { job_id: slug, items: [1, 2, 3, 4, 5, 6, 7].map((n) => piece(n)) });
  assert.equal(none.ok, false); assert.match(none.note, /7 the house holds already/); assert.doesNotMatch(none.note, /not https/);
  // More than one search may add: six are taken, and the rest is said.
  const big = await saveFind(env, { job_id: slug, items: [20, 21, 22, 23, 24, 25, 26, 27].map((n) => piece(n)) });
  assert.deepEqual([big.kept, big.over], [6, 2]); assert.match(big.over_note, /the first were taken/);
}));

test("two recordings with one title are two pieces; a text piece again on its own site is one", () => withFetch(async () => {
  const env = envOf();
  const session = (year) => piece(year, { kind: "video", source: "Sample Sessions", title: "Okonski, the full performance, live in the studio", url: `https://sessions.example.org/watch/${year}` });
  const slug = await searched(env, SONG, [session(2019), piece(1)]);
  await fileFind(env, SONG);
  const out = await saveFind(env, { job_id: slug, items: [session(2023), piece(1, { url: "https://site1.example.org/archive/the-talk-again/" }),
    piece(1, { url: "https://elsewhere.example.org/talk/" })] });
  assert.deepEqual([out.kept, out.held], [2, 1], "the second session and the other site's piece are kept; the reprint on its own site is not");
  assert.deepEqual((await findState(env, SONG)).items.map((p) => p.url).slice(2), ["https://sessions.example.org/watch/2023", "https://elsewhere.example.org/talk/"]);
}));

test("nothing new in a song's last hour never lengthens its life", () => withFetch(async () => {
  const env = envOf(), t0 = Date.parse("2026-06-01T12:00:00Z"), late = t0 + 180 * DAY - 30 * 60_000;
  const slug = await searched(env, SONG, [piece(1)], t0);
  await fileFind(env, SONG, { now: late });
  await saveFind(env, { job_id: slug, items: [] }, { now: late });
  const o = env.PROGRAMS.opts.get(`readfound:${slug}`);
  assert.equal(o.expirationTtl, undefined); assert.equal(o.expiration, Math.floor(t0 / 1000) + 180 * 86400);
}));

const KEY = "abcdefabcdefabcdefabcdef";
function house() {
  const e = envOf();
  return Object.assign(e, { PROGRAM_LIBRARY_KEY: KEY, ROOM_DEVICES: JSON.stringify(["Den"]), PROGRAM_BASE_URL: "https://x.test" });
}
const call = (e, path, init) => worker.fetch(new Request(`https://x.test/buttons/${KEY}${path}`, init), e, { waitUntil() {} });

test("the press on a song that has pieces: more is asked, the pages say so, and a late place opens as a code", () => withFetch(async () => {
  const e = house();
  const slug = await searched(e, SONG, [piece(1), piece(2)]);
  await searched(e, OTHER, [piece(8, { about: "song" })]);
  const body = () => new URLSearchParams({ t: "October", a: "Okonski", al: "Magnolia", room: "den" });
  assert.match(await (await call(e, "/about?t=October&a=Okonski&al=Magnolia")).text(), />Find more<\/button>/);
  assert.deepEqual((await (await call(e, "/tv/song?uri=x&t=October&a=Okonski&al=Magnolia")).json()).find, { state: "found", n: 2, slug, more: "ask" });
  assert.deepEqual((await (await call(e, "/tv/song?uri=x&t=Sunday&a=Okonski&al=Magnolia")).json()).find.n, 3, "its own and the artist's from the other song");
  const a = await (await call(e, "/readfind", { method: "POST", body: body(), headers: { accept: "application/json", origin: "https://x.test" } })).json();
  assert.deepEqual([a.ok, a.code], [true, "more"]); assert.match(a.say, /searching for more/);
  const again = await call(e, "/readfind", { method: "POST", body: body(), redirect: "manual" });
  assert.equal(again.headers.get("location"), `/buttons/${KEY}/tv/read?room=den&a=Okonski&t=October&al=Magnolia&fc=already`);
  const page = await (await call(e, "/tv/read?room=den&a=Okonski&t=October&al=Magnolia&fc=more")).text();
  assert.match(page, /searching for more: a few minutes/); assert.match(page, /data-wait>The curator is searching for more/);
  assert.match(await (await call(e, "/about?t=October&a=Okonski&al=Magnolia")).text(), /The curator is searching for more/);
  await saveFind(e, { job_id: slug, items: [3, 4, 5, 6, 7, 9].map((n) => piece(n)) });
  await fileFind(e, SONG); await saveFind(e, { job_id: slug, items: [10, 11, 12, 13].map((n) => piece(n)) });
  const code = await (await call(e, `/tv/read?room=den&a=Okonski&t=October&s=${slug}&x=11`)).text();
  assert.match(code, /Read it on your phone/); assert.match(code, /site13\.example\.org/);
  assert.equal((await call(e, `/tv/read?room=den&a=Okonski&t=October&s=${slug}&x=14`, { redirect: "manual" })).status, 303);
  // The other song's view lists the artist's pieces from this one, each by this song's place.
  const other = await (await call(e, "/tv/read?room=den&a=Okonski&t=Sunday&al=Magnolia")).text();
  assert.match(other, new RegExp(`&amp;s=${findSlug(OTHER)}&amp;x=0`)); assert.match(other, new RegExp(`&amp;s=${slug}&amp;x=11`));
  // A piece of the first song removed on the Shelf is gone from the other song's view too, and another takes its place.
  assert.equal(await readingAct(e, { act: "remove", pk: "w:https://site1.example.org/talk/" }), "removed");
  const after = await (await call(e, "/about?t=Sunday&a=Okonski&al=Magnolia")).text();
  assert.doesNotMatch(after, /site1\.example\.org/); assert.equal(after.match(/class="nbabri"/g).length, 12, "its own and eleven of the artist's");
  assert.equal((await (await call(e, "/tv/song?uri=x&t=Sunday&a=Okonski&al=Magnolia")).json()).find.n, 12);
}));

test("another song's piece is drawn as text, and one with no address of an ordinary site is not shown", () => withFetch(async () => {
  const e = house();
  await searched(e, SONG, [piece(1), piece(2)]);
  // The list as a careless hand might have left it (what is handed in is cleaned
  // before it is kept): markup in a title, and an address the house would never link.
  const list = JSON.parse(e.PROGRAMS.m.get("readindex:web"));
  list[0].items[0].title = "<img src=x onerror=alert(1)>";
  list[0].items[1].url = "javascript:alert(1)";
  e.PROGRAMS.m.set("readindex:web", JSON.stringify(list));
  for (const path of ["/about?t=Sunday&a=Okonski", "/tv/read?room=den&a=Okonski&t=Sunday"]) {
    const page = await (await call(e, path)).text();
    assert.match(page, /&lt;img src=x onerror=alert\(1\)&gt;/, path); assert.doesNotMatch(page, /<img src=x|javascript:/, path);
  }
}));

// ON THE SHELF'S READING (the owner, 2026-12-08: "where is the button for
// more articles found?"): About this song is the song playing; afterwards
// the pieces are on the Shelf, so the button is under each song's search there.
test("the Shelf's Reading: Find more under a song's search, by the song's key; the wait and 'that is all' are said there", () => withFetch(async () => {
  const e = house();
  const slug = await searched(e, SONG, [piece(1), piece(2)]);
  const shelf = (path, init) => worker.fetch(new Request(`https://x.test/notes/${KEY}${path}`, init), e, { waitUntil() {} });
  const page = await (await shelf("/reading?a=okonski")).text();
  assert.match(page, new RegExp(`<input type="hidden" name="do" value="more"><input type="hidden" name="slug" value="${slug}">[\\s\\S]*?<button type="submit" class="rdmore">Find more</button>`));
  const press = () => shelf("/reading/act", { method: "POST", body: new URLSearchParams({ do: "more", slug, a: "okonski" }), headers: { origin: "https://x.test" }, redirect: "manual" });
  const went = await press();
  assert.equal(went.status, 303); assert.equal(went.headers.get("location"), `/notes/${KEY}/reading?a=okonski&said=find-more`);
  const [job] = await findJobs(e);
  assert.deepEqual([job.job_id, job.song, job.artist, job.album, job.more], [slug, "October", "Okonski", "Magnolia", true]);
  const after = await (await shelf("/reading?a=okonski&said=find-more")).text();
  assert.match(after, /class="rdsaid" role="status">Asked\. The curator is searching for more/);
  assert.match(after, /The curator is searching for more\. A few minutes: open this page again/); assert.doesNotMatch(after, /class="rdmore"/);
  assert.equal((await press()).headers.get("location"), `/notes/${KEY}/reading?a=okonski&said=find-already`);
  // Nothing new: said under the search, and no button for two weeks.
  await saveFind(e, { job_id: slug, items: [] });
  const done = await (await shelf("/reading?a=okonski")).text();
  assert.match(done, /That is all the curator found for this song/); assert.doesNotMatch(done, /class="rdmore"/);
  assert.equal((await press()).headers.get("location"), `/notes/${KEY}/reading?a=okonski&said=find-all`);
  // A key that names no kept search, and a house with no curator.
  assert.equal((await shelf("/reading/act", { method: "POST", body: new URLSearchParams({ do: "more", slug: "no-such-song", a: "okonski" }), redirect: "manual" })).headers.get("location"),
    `/notes/${KEY}/reading?a=okonski&said=find-no-song`);
  assert.equal((await shelf("/reading/act", { method: "POST", body: new URLSearchParams({ do: "more", slug, a: "okonski" }), headers: { origin: "https://evil.example" } })).status, 403);
  delete e.REQUEST_ROUTINE_ID;
  assert.doesNotMatch(await (await shelf("/reading?a=okonski")).text(), /class="rdmore"|That is all/);
}));
