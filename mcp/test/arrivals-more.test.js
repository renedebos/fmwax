// THE THREE OTHER LISTS (the owner, 2026-12-30: "are we selecting truly from
// the real pool of new releases or are we missing out on lots of records?"):
// Wikipedia's hip-hop page, the Transglobal World Music Chart and Irie Ites'
// reviews, beside the year's list (arrivals-more.js).
import { test } from "node:test";
import assert from "node:assert/strict";

import { parseHipHop, feedItems, parseWorld, parseReggae, moreSources, moreRefresh, moreLoad, moreKey, MORE_STALE_MS } from "../arrivals-more.js";
import { arrivalsSlice, arrivalsOp } from "../arrivals.js";

const NOW = Date.parse("2026-12-06T05:00:00Z");
const DAY = 24 * 60 * 60 * 1000, HOUR = 60 * 60 * 1000;
const QUICK = { pauseMs: 0 };
function makeStore() {
  const kept = new Map();
  return { kept, get: async (k) => structuredClone(kept.get(k)), put: async (k, v) => { kept.set(k, structuredClone(v)); } };
}

const HIPHOP = `== Events ==
{| class="wikitable"
| 1 || Nobody || ''Not an album''
|}
== Released albums ==

=== January ===
{| class="wikitable" style="text-align:center;"
|+
! scope="col" |Day
! scope="col" |Artist(s)
! scope="col" |Album
! scope="col" |Record label(s)
! scope="col" |Entering chart position
|-
| 1
| [[Treach]]
| ''Lyrical Miracle Mixtape''
| Self-released<ref>{{Cite web |title=A | B
|-
|url=https://example.org}}</ref>
|
|-
| rowspan="2" | 2
| [[Currensy|Curren$y]] & [[Harry Fraud]]
| ''[[Off (album)|Off To The Races]]''
| rowspan=2 | Jet Life, [[Empire Distribution|Empire]]<ref name="x" />
| Debuted at No. 9
|-
| G Perico <!-- | hidden -->
| ''Hard Reset''
|
|}
=== February ===
{| class="wikitable"
|-
| 13 || [[Slimka]] || ''On Y Va'' || Colors ||
|-
| TBA
| Someone
| ''Later''
| X
|}
== Highest-charting songs ==
=== March ===
{| class="wikitable"
|-
| 3
| Not
| ''An Album''
| X
|}`;

test("the hip-hop page: a month's day, artist, album and label, cells that span rows, and only its albums", () => {
  assert.deepEqual(parseHipHop(HIPHOP, 2026), [
    ["2026-01-01", "Treach", "Lyrical Miracle Mixtape", "hip-hop", "Self-released", "Treach", "hiphop"],
    ["2026-01-02", "Curren$y & Harry Fraud", "Off To The Races", "hip-hop", "Jet Life, Empire", "Currensy", "hiphop"],
    ["2026-01-02", "G Perico", "Hard Reset", "hip-hop", "Jet Life, Empire", "", "hiphop"],
    ["2026-02-13", "Slimka", "On Y Va", "hip-hop", "Colors", "Slimka", "hiphop"],
  ]);
  assert.deepEqual(parseHipHop("no albums", 2026), []);
  assert.deepEqual(parseHipHop(null, 2026), []);
});

const item = (title, date, { cats = [], body = "" } = {}) => `<item>\n<title>${title}</title>\n<pubDate>${date}</pubDate>\n` +
  cats.map((c) => `<category><![CDATA[${c}]]></category>`).join("") + `<content:encoded><![CDATA[${body}]]></content:encoded></item>`;
const rss = (items) => `<?xml version="1.0"?><rss><channel><title>The site</title>${items.join("\n")}</channel></rss>`;
const DEC = item("TWMC December 2026 Chart", "Mon, 30 Nov 2026 22:37:23 +0000", { body:
  "<p><img src=\"x\" />1. <strong>Mahsa Vahdat &amp; Marjan Vahdat</strong> · Heart’s Endless Garden: Woven Verses · Valley / KKV [4]</p><hr />" +
  "<p>5. <strong>Ballaké Sissoko</strong> · Djelimady N°1 · Nø Førmat! [-]<br />\n9. <strong>V.A.</strong> · A Compilation · Strut [-]<br />\n11. <strong>King Ayisoba</strong> · Pure Confusion · Mais Um [6]</p><p>Not a line</p>" });
const NOV = item("TWMC November 2026 Chart", "Sat, 31 Oct 2026 10:00:00 +0000", { body: "<p>6. <strong>King Ayisoba</strong> · Pure Confusion · Mais Um [-]</p>" });

test("the world chart: an album's day is the first chart that had it, and no various artists", () => {
  assert.deepEqual(parseWorld(feedItems(rss([DEC, NOV]))), [
    ["2026-10-31", "King Ayisoba", "Pure Confusion", "world music", "Mais Um", "", "world"],
    ["2026-11-30", "Mahsa Vahdat & Marjan Vahdat", "Heart’s Endless Garden: Woven Verses", "world music", "Valley / KKV", "", "world"],
    ["2026-11-30", "Ballaké Sissoko", "Djelimady N°1", "world music", "Nø Førmat!", "", "world"],
  ]);
  assert.deepEqual(parseWorld(feedItems("<html>a page, not a feed</html>")), []);
});

const review = (n, date, cats = ["Artist Longplayer", "Reviews", "Roots Reggae"]) => item(`Act ${n} &#8220;Album ${n}&#8221; (Label ${n})`, date, { cats });
test("a review: artist, album and label from its title, the style from where it is filed", () => {
  const rows = parseReggae(feedItems(rss([
    item("Alpha &#038; Omega meets Wellette Seyon &#8220;Daughter Of Zion&#8221; (Steppas Records)", "Wed, 25 Nov 2026 08:00:00 +0000", { cats: ["Artist Longplayer", "Dub", "Reggae"] }),
    item("Tasheeno &#8220;Trippin&#8221; (Union World Music)", "Fri, 02 Oct 2026 08:00:00 +0000", { cats: ["Afrobeats", "Reviews"] }),
    item("Someone &#8220;No Label Said&#8221;", "Thu, 01 Oct 2026 08:00:00 +0000", { cats: ["Reviews"] }),
    item("The magazine moves house", "Thu, 01 Oct 2026 08:00:00 +0000"),
  ])));
  assert.deepEqual(rows, [
    ["2026-11-25", "Alpha & Omega meets Wellette Seyon", "Daughter Of Zion", "reggae, dub", "Steppas Records", "", "reggae"],
    ["2026-10-02", "Tasheeno", "Trippin", "afrobeats", "Union World Music", "", "reggae"],
    ["2026-10-01", "Someone", "No Label Said", "reggae", "", "", "reggae"],
  ]);
});

// The web, faked: what each address answers, and everything asked.
function web(answers) {
  const asked = [];
  const fetcher = async (u, init) => {
    asked.push({ url: String(u), ua: init.headers["user-agent"] });
    const a = answers(new URL(String(u)));
    return a === null ? new Response("no", { status: 503 }) : typeof a === "string" ? new Response(a) : Response.json(a);
  };
  return { asked, fetcher };
}
const reviews = (from, n) => rss(Array.from({ length: n }, (_, i) => review(from + i, new Date(NOW - (from + i) * 4 * DAY).toUTCString())));
const good = (u) => {
  if (u.hostname === "en.wikipedia.org") return u.searchParams.get("page") === "2026 in hip-hop" ? { parse: { wikitext: HIPHOP } } : { error: {} };
  if (u.hostname === "www.transglobalwmc.com") return rss([DEC, NOV]);
  if (u.hostname === "www.irieites.de") { const p = Number(u.searchParams.get("paged") ?? 1); return p <= 2 ? reviews((p - 1) * 10, 10) : reviews(20, 3); }
  return null;
};

test("one list a run, each read once a week, and only the three places asked", async () => {
  const store = makeStore(), w = web(good), years = [2026, 2025];
  const said = [];
  for (let i = 0; i < 4; i++) said.push(await moreRefresh(store, w.fetcher, years, NOW + i, QUICK));
  assert.deepEqual(said.map((s) => [s.source, s.ok, s.albums ?? s.why]), [
    ["Wikipedia's 2026 in hip-hop", true, 4], ["Wikipedia's 2025 in hip-hop", false, "not read"],
    ["the Transglobal World Music Chart", true, 3], ["Irie Ites' reviews", true, 23]]);
  assert.equal(await moreRefresh(store, w.fetcher, years, NOW + 5, QUICK), null, "nothing due");
  assert.equal(await moreRefresh(store, w.fetcher, years, NOW + 5 * HOUR, QUICK), null, "one that failed waits six hours");
  assert.equal((await moreRefresh(store, w.fetcher, years, NOW + 7 * HOUR, QUICK)).ok, false);
  assert.deepEqual([...new Set(w.asked.map((a) => new URL(a.url).hostname))].sort(), ["en.wikipedia.org", "www.irieites.de", "www.transglobalwmc.com"]);
  assert.ok(w.asked.every((a) => /fmwax/.test(a.ua)), "the house names itself");
  assert.equal((await moreLoad(store, years)).length, 30);
});

test("the reviews: every page the first time, then the newest beside those kept, the first day standing", async () => {
  const store = makeStore(), w = web(good), years = [];
  assert.equal((await moreRefresh(store, w.fetcher, years, NOW, QUICK)).source, "the Transglobal World Music Chart");
  await moreRefresh(store, w.fetcher, years, NOW, QUICK);
  const pages = () => w.asked.filter((a) => a.url.includes("irieites")).length;
  assert.equal(pages(), 3, "until a page is not full");
  const later = NOW + MORE_STALE_MS + 1000;
  const next = web((u) => (u.hostname === "www.irieites.de" ? rss([review(99, new Date(later).toUTCString()), review(3, new Date(later).toUTCString())]) : null));
  await moreRefresh(store, next.fetcher, years, later, QUICK);
  const got = await moreRefresh(store, next.fetcher, years, later, QUICK);
  assert.deepEqual(got, { source: "Irie Ites' reviews", ok: true, albums: 24 });
  assert.equal(next.asked.filter((a) => a.url.includes("irieites")).length, 1);
  assert.equal(store.kept.get(moreKey("reggae")).rows.find((r) => r[1] === "Act 3")[0], new Date(NOW - 12 * DAY).toISOString().slice(0, 10));
  // Rows older than the window and a little go.
  await store.put(moreKey("reggae"), { at: NOW, rows: [["2025-01-01", "Gone", "Old", "reggae", "", "", "reggae"]] });
  await moreRefresh(store, next.fetcher, years, later + 7 * HOUR, QUICK);
  await moreRefresh(store, next.fetcher, years, later + 7 * HOUR, QUICK);
  assert.ok(!store.kept.get(moreKey("reggae")).rows.some((r) => r[1] === "Gone"));
});

test("a list that comes back far shorter, or not at all, keeps the copy", async () => {
  const store = makeStore();
  const rows = Array.from({ length: 10 }, (_, i) => ["2026-11-01", `Act ${i}`, `Album ${i}`, "world music", "", "", "world"]);
  await store.put(moreKey("world"), { at: NOW - 8 * DAY, rows });
  await store.put(moreKey("reggae"), { at: NOW, rows: [] });
  const w = web(good);
  assert.deepEqual(await moreRefresh(store, w.fetcher, [], NOW, QUICK), { source: "the Transglobal World Music Chart", ok: false, why: "only 3 albums, 10 kept" });
  assert.equal((await moreLoad(store, [])).length, 10);
  const down = await moreRefresh(store, async () => { throw new Error("down"); }, [], NOW + 7 * HOUR, QUICK);
  assert.deepEqual([down.ok, down.why], [false, "not read"]);
  assert.equal((await moreLoad(store, [])).length, 10);
});

const main = Array.from({ length: 80 }, (_, i) => ["2026-11-10", `Rock ${i}`, `R${i}`, "Rock", "L", ""])
  .concat(Array.from({ length: 20 }, (_, i) => ["2026-11-10", `Known MC ${i}`, `K${i}`, "Hip-hop", "L", ""]), [["2026-11-10", "Afro One", "A1", "Afrobeats", "L", ""]]);
const rappers = Array.from({ length: 300 }, (_, i) => ["2026-11-11", `Rapper ${i}`, `M${i}`, "hip-hop", "Self-released", "", "hiphop"]);
const world = Array.from({ length: 25 }, (_, i) => ["2026-10-31", `World ${i}`, `W${i}`, "world music", "L", "", "world"]);
const reggae = Array.from({ length: 15 }, (_, i) => ["2026-10-20", `Roots ${i}`, `D${i}`, "reggae, dub", "L", "", "reggae"]);
const all = [...main, ...rappers, ...world, ...reggae];
const count = (s, word) => s.albums.filter((l) => l.includes(`· ${word}`)).length;

test("with no style asked the thousand rappers never crowd the slice; reggae and world are in it", () => {
  for (const seed of ["a", "b", "c"]) {
    const s = arrivalsSlice(all, { now: NOW, seed });
    assert.equal(s.albums.length, 36);
    assert.equal(count(s, "Rapper "), 0);
    assert.equal(count(s, "Known MC ") >= 2, true);
    assert.ok(count(s, "World ") >= 2 && count(s, "Roots ") >= 2);
  }
});

test("asked for: hip-hop is half the list's and half the page's, reggae the reviews', African the chart's too", () => {
  const rap = arrivalsSlice(all, { now: NOW, seed: "a", words: "new hip-hop" });
  assert.equal(count(rap, "Known MC "), 15);
  assert.equal(count(rap, "Rapper "), 15);
  assert.match(rap.note, /30 of these are filed under the style asked for/);
  const dub = arrivalsSlice(all, { now: NOW, seed: "a", words: "only reggae" });
  assert.equal(count(dub, "Roots "), 15);
  assert.ok(dub.albums.some((l) => /^by 2026-10-20 · Roots \d+ · D\d+ · L · reggae, dub$/.test(l)));
  assert.match(dub.note, /A day written "by" is when a chart or a review first named the album, not its release/);
  const african = arrivalsSlice(all, { now: NOW, seed: "a", words: "new african music" });
  assert.ok(african.albums.some((l) => l.includes("Afro One")));
  assert.ok(count(african, "World ") >= 10);
  assert.match(african.note, /tell the style and the country yourself/);
  assert.ok(count(arrivalsSlice(all, { now: NOW, seed: "a", words: "world music" }), "World ") >= 25);
});

test("this month only: no album whose day is only a chart's or a review's", () => {
  const s = arrivalsSlice([...all, ["2026-12-01", "Reviewed", "Lately", "reggae", "", "", "reggae"]], { now: NOW, seed: "a", recent: "month", words: "reggae" });
  assert.ok(!s.albums.some((l) => l.startsWith("by ") || l.includes("Reviewed")));
  assert.doesNotMatch(s.note, /written "by"/);
});

test("an act on the year's list and another is taken once, as the year's list has it", () => {
  const s = arrivalsSlice([["2026-11-06", "Tinariwen", "Hoggar", "Desert blues", "Wedge", ""], ["2026-10-31", "Tinariwen", "Hoggar", "world music", "Wedge", "", "world"]], { now: NOW, seed: "a" });
  assert.deepEqual(s.albums, ["2026-11-06 · Tinariwen · Hoggar · Wedge · Desert blues"]);
  assert.doesNotMatch(s.note, /Transglobal/);
});

test("the station's slice holds all four, and the read of the others goes on behind its answer", async () => {
  const store = makeStore();
  for (const y of [2026, 2025]) await store.put(`arrivals:${y}`, { at: NOW, rows: y === 2026 ? main : [["2025-12-20", "Z", "Old", "Pop", "", ""]] });
  const w = web(good), later = [];
  const ask = (n) => arrivalsOp(store, w.fetcher, "arrivals-slice", { seed: "a", words: "hip-hop" }, NOW + n, { after: (p) => later.push(p), ...QUICK });
  const first = await ask(0);
  assert.equal(count(first.slice, "Treach"), 0, "not waited for");
  assert.equal(later.length, 1);
  await Promise.all(later);
  const second = await ask(1);
  assert.equal(count(second.slice, "Treach"), 1);
  assert.match(second.slice.note, /Wikipedia's list of the year's albums, with Wikipedia's hip-hop page\)/);
  assert.deepEqual(moreSources([2026]).map((s) => s.id), ["hiphop:2026", "world", "reggae"]);
});
