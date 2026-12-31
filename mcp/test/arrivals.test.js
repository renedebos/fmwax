// NEW ARRIVALS (the owner, 2026-12-05): what came out in the last twelve
// months, in every style. Its list is the house's own copy of Wikipedia's
// "List of <year> albums" (arrivals.js): read when first needed, read again
// only while the DJ plays and the copy is over a week old; a job carries a
// slice; and the house counts each song's release date when a set lands.
import { test } from "node:test";
import assert from "node:assert/strict";

import { __test } from "../worker.js";
import { makeEnv, installFetch } from "./harness.js";
import { PERSONAS, ROSTER, DJ_ASKS, GLANCE, TUNE, WHICH, WHICH_SCRIPTS, WHICH_NEEDS } from "../djs.js";
import { parseArrivals, fetchArrivals, arrivalYears, refreshYear, arrivalsRefresh, arrivalsLoad, arrivalsSlice, arrivalsFor, arrivalsWatch, arrivalsOp,
  pageStyles, stylesFill, arrivalsUpkeep,
  ARRIVALS_DJ, ARRIVALS_STALE_MS } from "../arrivals.js";
import { setBreaks } from "../setcheck.js";
import { dialsOf, tunedSpacing, tuningWords, tuningSummary } from "../tuning.js";
import { backendPrompt } from "../voice.js";
import { TOOLS } from "../toollist.js";

const { callTool } = __test;
const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse("2026-12-06T05:00:00Z");

// A month's table as Wikipedia writes it: a day cell that spans its rows, a
// reference last, a genre for some, a link with other words, and a footnote.
const PAGE = `== Fourth quarter ==
=== October ===
{| class="wikitable plainrowheaders"
|+ List of albums released in October 2026
| colspan="6" style="text-align:center;"|{{Monthbar|Jan=no}}
|-
! scope="col"| Release date
! scope="col"| Artist
! scope="col"| Album
! scope="col"| Genre
! scope="col"| Label
! scope="col"| {{abbr|Ref.|Reference}}
|-
! scope="row" rowspan="2" style="text-align: center;" | October<br>16
| [[Richard Thompson (musician)|Richard Thompson]]
| ''[[Hippies, Thugs and Heroes]]''
| [[Folk rock]]
| [[New West Records|New West]]
| <ref>{{cite web |url=https://example.org/a |title=A | B}}</ref>
|-
| [[Sean Mason]]
| ''State of the Art''<ref name="x" />
| [[Jazz]]
| Taylor Christian Records
|
|-
! scope="row"rowspan="1"  style="text-align: center;" | October<br />30
| Various artists
| ''BCR10''
|
| [[Big Crown Records|Big Crown]]
|
|}
=== November ===
{| class="wikitable plainrowheaders"
|-
! scope="row" style="text-align: center;" | November<br>6
| [[The Winston Brothers]]
| ''Sweets''
|
| [[Colemine Records|Colemine]]
| <ref>x</ref>
|}
==References==`;

test("a page of the year's albums is read into day, artist, album, genre, label and the artist's page", () => {
  assert.deepEqual(parseArrivals(PAGE, 2026), [
    ["2026-10-16", "Richard Thompson", "Hippies, Thugs and Heroes", "Folk rock", "New West", "Richard Thompson (musician)"],
    ["2026-10-16", "Sean Mason", "State of the Art", "Jazz", "Taylor Christian Records", "Sean Mason"],
    ["2026-10-30", "Various artists", "BCR10", "", "Big Crown", ""],
    ["2026-11-06", "The Winston Brothers", "Sweets", "", "Colemine", "The Winston Brothers"],
  ]);
  assert.deepEqual(parseArrivals("no tables here", 2026), []);
});

// Wikipedia, faked: what each page holds, and every page asked for. `acts`
// are the artists' own pages, asked fifty at a time: a title's words, null
// for a page that is not there, and "down" for a Wikipedia that fails.
function wikipedia(pages, acts = {}) {
  const heard = [], asked = [];
  const inner = globalThis.fetch;
  globalThis.fetch = async (u, init = {}) => {
    const url = new URL(String(u));
    if (url.hostname !== "en.wikipedia.org") return inner(u, init);
    if (url.searchParams.get("action") === "query") {
      const titles = url.searchParams.get("titles").split("|");
      asked.push(titles);
      if (acts === "down") return new Response("busy", { status: 503 });
      const of = (t) => (typeof acts === "function" ? acts(t) : acts[t]);
      const redirects = titles.filter((t) => of(t)?.to).map((t) => ({ from: t, to: of(t).to }));
      const real = titles.map((t) => of(t)?.to ?? t);
      return Response.json({ query: { redirects, pages: real.map((t) => (typeof of(t) === "string"
        ? { title: t, revisions: [{ slots: { main: { content: of(t) } } }] } : { title: t, missing: true })) } });
    }
    const title = url.searchParams.get("page");
    heard.push({ title, ua: new Headers(init.headers).get("user-agent") });
    const w = typeof pages === "function" ? pages(title) : pages[title];
    if (w === undefined || w === null) return Response.json({ error: { code: "missingtitle" } });
    return Response.json({ parse: { title, wikitext: w } });
  };
  return { heard, asked, restore: () => { globalThis.fetch = inner; } };
}
const row = (day, artist, album, genre = "", label = "", page = "") => [day, artist, album, genre, label, page];
// The station object's storage and its fetch, as arrivals.js is handed them.
const web = (u, init) => globalThis.fetch(u, init);
// No waiting between a run's calls to Wikipedia: there is no Wikipedia here.
const QUICK = { pauseMs: 0 };
function makeStore() {
  const kept = new Map();
  return { kept, get: async (k) => structuredClone(kept.get(k)), put: async (k, v) => { kept.set(k, structuredClone(v)); } };
}
// The three other lists (arrivals-more.js) as just read: their own tests are
// in arrivals-more.test.js.
const moreRead = async (store, at = NOW) => {
  for (const id of ["hiphop:2026", "hiphop:2025", "world", "reggae"]) await store.put(`arrivals:more:${id}`, { at, rows: [] });
};
const table = (rows) => `{| class="wikitable"\n${rows.map(([d, a, t, g, l, p]) => {
  const m = new Date(`${d}T00:00:00Z`);
  return `|-\n! scope="row" | ${m.toLocaleString("en-US", { month: "long", timeZone: "UTC" })}<br>${m.getUTCDate()}\n| ${p ? `[[${p}|${a}]]` : a}\n| ''${t}''\n| ${g}\n| ${l}\n|`;
}).join("\n")}\n|}`;

test("a year on one page, and a year the first page only names the halves of", async () => {
  const store = makeStore();
  const sp = installFetch({});
  const w = wikipedia({
    "List of 2025 albums": table([row("2025-12-12", "A", "One")]),
    "List of 2026 albums": "For lists, see:\n* [[List of 2026 albums (January–June)]]\n* [[List of 2026 albums (July–December)]]",
    "List of 2026 albums (January–June)": table([row("2026-03-01", "B", "Two")]),
    "List of 2026 albums (July–December)": table([row("2026-10-01", "C", "Three"), row("2026-09-01", "D", "Four")]),
  });
  try {
    assert.deepEqual(await fetchArrivals(web, 2025), [row("2025-12-12", "A", "One")]);
    assert.deepEqual((await fetchArrivals(web, 2026)).map((r) => r[1]), ["B", "D", "C"], "both halves, oldest first");
    assert.equal(await fetchArrivals(web, 2024), null, "a page that is not there is no list");
    assert.match(w.heard[0].ua, /fmwax/, "the house names itself to Wikipedia");
  } finally { w.restore(); sp.restore(); }
});

test("the window's years: one for most of December's, two across a new year", () => {
  assert.deepEqual(arrivalYears(Date.parse("2026-12-31T23:00:00Z")), [2026, 2025]);
  assert.deepEqual(arrivalYears(Date.parse("2027-01-02T00:00:00Z")), [2027, 2026]);
});

test("the list is read when first needed, and again only when its copy is over a week old", async () => {
  const store = makeStore();
  const sp = installFetch({});
  let albums = [row("2026-11-01", "A", "One"), row("2026-10-01", "B", "Two")];
  const w = wikipedia((title) => (title === "List of 2026 albums" ? table(albums) : title === "List of 2025 albums" ? table([row("2025-12-20", "Z", "Old")]) : null));
  try {
    // Nothing kept and nobody building: an empty list, and no call.
    assert.deepEqual(await arrivalsLoad(store, web, NOW), { rows: [], at: null });
    assert.equal(w.heard.length, 0);
    // A job's first need of it reads both years.
    const first = await arrivalsLoad(store, web, NOW, { build: true });
    assert.equal(first.rows.length, 3);
    assert.equal(first.at, NOW);
    assert.equal(w.heard.length, 2);
    // Fresh: the watch reads nothing.
    assert.equal(await arrivalsRefresh(store, web, NOW + 6 * DAY), null);
    assert.equal(w.heard.length, 2);
    // Over a week old: one year a look, the oldest copy first, then the other, then nothing.
    albums = [...albums, row("2026-12-04", "C", "Three")];
    const a = await arrivalsRefresh(store, web, NOW + ARRIVALS_STALE_MS + 1000);
    assert.equal(a.ok, true);
    assert.equal(w.heard.length, 3);
    const b = await arrivalsRefresh(store, web, NOW + ARRIVALS_STALE_MS + 2000);
    assert.equal(b.ok, true);
    assert.notEqual(a.year, b.year);
    assert.equal(await arrivalsRefresh(store, web, NOW + ARRIVALS_STALE_MS + 3000), null);
    assert.equal((await arrivalsLoad(store, web, NOW + 8 * DAY)).rows.length, 4);
  } finally { w.restore(); sp.restore(); }
});

test("a read that fails, or comes back far shorter, keeps the old copy and waits an hour", async () => {
  const store = makeStore();
  const sp = installFetch({});
  let page = table(Array.from({ length: 10 }, (_, i) => row("2026-11-01", `Act ${i}`, `Album ${i}`)));
  let down = false;
  const w = wikipedia((title) => (down ? null : title === "List of 2026 albums" ? page : title === "List of 2025 albums" ? table([row("2025-12-20", "Z", "Old")]) : null));
  try {
    assert.equal((await refreshYear(store, web, 2026, NOW)).albums, 10);
    await refreshYear(store, web, 2025, NOW + 8 * DAY);
    page = table([row("2026-11-01", "Act 0", "Album 0")]);
    const later = NOW + 8 * DAY;
    const got = await arrivalsRefresh(store, web, later);
    assert.equal(got.ok, false);
    assert.match(got.why, /only 1 albums, 10 kept/);
    assert.equal((await arrivalsLoad(store, web, later)).rows.length, 11, "the copy kept stands");
    const calls = w.heard.length;
    assert.equal(await arrivalsRefresh(store, web, later + 10 * 60 * 1000), null, "not again inside the hour");
    assert.equal(w.heard.length, calls);
    page = null;
    assert.equal((await arrivalsRefresh(store, web, later + 61 * 60 * 1000)).ok, false, "tried again after it");
    // A house with no list and a Wikipedia that is down: a job's first need
    // of it waits once, and the next job inside the hour does not wait again.
    const bare = makeStore();
    down = true;
    const t = later + 3 * 60 * 60 * 1000;
    const before = w.heard.length;
    assert.deepEqual(await arrivalsLoad(bare, web, t, { build: true }), { rows: [], at: null });
    const once = w.heard.length;
    assert.ok(once > before);
    await arrivalsLoad(bare, web, t + 60 * 1000, { build: true });
    assert.equal(w.heard.length, once, "not read again inside the hour");
  } finally { w.restore(); sp.restore(); }
});

const LIST = [
  ...Array.from({ length: 60 }, (_, i) => row("2026-11-10", `Recent ${i}`, `Album R${i}`, i % 6 === 0 ? "Jazz" : "", "Label")),
  ...Array.from({ length: 60 }, (_, i) => row("2026-03-10", `Earlier ${i}`, `Album E${i}`, "", "Label")),
  row("2026-11-11", "Reissued", "Old Record (Deluxe Edition)"), row("2026-11-11", "Concert", "Live at the Hall"),
  row("2026-11-11", "Grinder", "Noise", "Grindcore, death metal"), row("2026-11-11", "Quartet", "Strings", "Classical"),
  row("2026-11-11", "Free", "Blow", "Free jazz"), row("2026-11-11", "Various Artists", "A Label at Ten"),
  row("2026-12-20", "Announced", "Not Out Yet"), row("2025-11-01", "Too Old", "Last Year"),
];

test("a job's slice: three dozen albums, two in three from the last three months, none that are not for this DJ", () => {
  const s = arrivalsSlice(LIST, { now: NOW, seed: "job-1", at: NOW - 3 * DAY });
  assert.equal(s.albums.length, 36);
  assert.equal(s.albums.filter((l) => l.includes("Recent ")).length, 24);
  assert.equal(s.albums.filter((l) => l.includes("Earlier ")).length, 12);
  for (const out of ["Reissued", "Concert", "Grinder", "Quartet", "Free ·", "Various Artists", "Announced", "Too Old"]) {
    assert.ok(!s.albums.some((l) => l.includes(out)), out);
  }
  assert.match(s.albums[0], /^2026-11-10 · Recent \d+ · Album R\d+ · Label/);
  assert.match(s.note, /120 albums out in the last twelve months, read 3 days ago/);
  assert.match(s.note, /not the check[^]*`released`/);
  assert.deepEqual(arrivalsSlice(LIST, { now: NOW, seed: "job-1" }).albums, s.albums, "the same slice for the same job");
  assert.notDeepEqual(arrivalsSlice(LIST, { now: NOW, seed: "job-2" }).albums, s.albums);
  assert.equal(arrivalsSlice([], { now: NOW }), null);
});

test("the slice follows the dial, the words and what was played", () => {
  const season = arrivalsSlice(LIST, { now: NOW, seed: "a", recent: "season" });
  assert.ok(season.albums.every((l) => l.includes("Recent ")));
  assert.match(season.note, /in the last three months/);
  assert.equal(arrivalsSlice(LIST, { now: NOW, seed: "a", recent: "month" }).albums.length, 36);
  assert.equal(arrivalsSlice(LIST, { now: NOW + 80 * DAY, seed: "a", recent: "month" }), null, "nothing out in the month: no slice");
  // A style asked for: the albums the list files under it come first.
  const jazz = arrivalsSlice(LIST, { now: NOW, seed: "a", words: "only jazz tonight" });
  assert.equal(jazz.albums.filter((l) => l.endsWith("· Jazz")).length, 10);
  assert.match(jazz.note, /10 of these are filed under the style asked for; the list knows a style for few of its albums yet, so search the rest/);
  // An act played lately stays out.
  const s = arrivalsSlice(LIST, { now: NOW, seed: "a", recent: "season", avoid: ["Recent 1, Guest — A Song", "Recent 2 — Another"] });
  assert.ok(!s.albums.some((l) => / · Recent [12] · /.test(l)));
});

test("with no style asked, a slice has two albums of each style the list can name", () => {
  const styles = ["Hip-hop", "R&B, soul", "Country", "Folk", "Electronic", "Jazz", "Reggaeton, Latin pop", "Reggae", "Afrobeats", "Blues", "Synth-pop", "Punk rock"];
  const list = [
    ...Array.from({ length: 300 }, (_, i) => row("2026-11-10", `Rock ${i}`, `Album ${i}`)),
    ...styles.map((g, i) => row("2026-05-10", `Styled Old ${i}`, `Early ${i}`, g)),
    ...styles.slice(0, 6).map((g, i) => row("2026-11-12", `Styled New ${i}`, `Late ${i}`, g)),
    ...styles.slice(0, 3).map((g, i) => row("2026-04-12", `Styled Third ${i}`, `Spring ${i}`, g)),
  ];
  for (const seed of ["a", "b", "c"]) {
    const s = arrivalsSlice(list, { now: NOW, seed });
    assert.equal(s.albums.length, 36);
    // Every style is there, twice where the list has two; the newer album of a style first.
    for (let i = 0; i < 12; i++) assert.ok(s.albums.some((l) => l.includes(`Styled Old ${i} `) || l.includes(`Styled Third ${i} `)), `${styles[i]}, ${seed}`);
    for (let i = 0; i < 6; i++) assert.ok(s.albums.some((l) => l.includes(`Styled New ${i} `)), `${styles[i]} of the newer months, ${seed}`);
    for (let i = 3; i < 6; i++) assert.equal(s.albums.filter((l) => l.endsWith(`· ${styles[i]}`)).length, 2, `${styles[i]}, ${seed}`);
    for (let i = 6; i < 12; i++) assert.equal(s.albums.filter((l) => l.endsWith(`· ${styles[i]}`)).length, 1, `${styles[i]}, ${seed}`);
  }
  // A style asked for is its own lead: no spread beside it.
  const jazz = arrivalsSlice(list, { now: NOW, seed: "a", words: "jazz" });
  assert.equal(jazz.albums.filter((l) => /· Jazz$/.test(l)).length, 2);
  assert.match(jazz.note, /2 of these are filed under the style asked for/);
});

// --- the styles, from the acts' own pages ----------------------------------

const BOX = (genre, more = "") => `{{Short description|American band}}\n{{Infobox musical artist\n| name = X\n| origin = [[Detroit]]\n${genre}\n| years_active = 2019–present\n| label = [[Matador Records|Matador]]\n${more}}}\n'''X''' are a band.`;

test("a page's opening box gives the act's styles, however the box writes them", () => {
  assert.equal(pageStyles(BOX("| genre = [[Indie rock]], [[dream pop]]<ref>{{cite web|url=x|title=y}}</ref>")), "indie rock, dream pop");
  assert.equal(pageStyles(BOX("| genre        = {{hlist|[[Hip hop music|Hip hop]]|[[trap music|trap]]}}")), "hip hop, trap");
  assert.equal(pageStyles(BOX("| genre = {{flatlist|\n* [[Jazz]]\n* [[Soul music|Soul]]\n* [[Funk]]\n* [[Gospel music|Gospel]]\n* [[Blues]]\n}}")), "jazz, soul, funk, gospel", "four at most");
  assert.equal(pageStyles(BOX("| genres = Country, Americana")), "country, americana");
  assert.equal(pageStyles(BOX("|genre={{hlist|Afrobeats|amapiano}}")), "afrobeats, amapiano");
  // A field left empty is no style, never the next field's words.
  assert.equal(pageStyles(BOX("| genre = \n| occupation = Musician, singer, songwriter")), "");
  assert.equal(pageStyles(BOX("| occupation = Singer")), "");
  assert.equal(pageStyles("#REDIRECT [[Somewhere]]"), "");
  assert.equal(pageStyles(null), "");
  // A box on one line ends the genre where the next field begins.
  assert.equal(pageStyles("{{Infobox musical artist | name = X | genre = [[Reggae]] | label = [[Island Records|Island]] }}"), "reggae");
});

test("the styles are read fifty acts a call, the newest albums first, kept, and not asked twice", async () => {
  const store = makeStore();
  const sp = installFetch({});
  // 130 acts with no genre written, each with a page; two with a genre written and one with no page.
  const acts = Array.from({ length: 130 }, (_, i) => row(`2026-${String(1 + (i % 11)).padStart(2, "0")}-10`, `Act ${i}`, `Album ${i}`, "", "L", `Act ${i} (band)`));
  const list = [...acts, row("2026-11-20", "Written", "Has One", "Jazz", "L", "Written"), row("2026-11-21", "Unlinked", "No Page")];
  const page = (t) => {
    const n = Number(/Act (\d+)/.exec(t)?.[1]);
    if (n === 3) return null;                                // no such page
    if (n === 4) return BOX("| occupation = Singer");        // a page that names none
    if (n === 5) return { to: "The Fives" };                 // a redirect
    if (t === "The Fives") return BOX("| genre = [[Ska]]");
    return BOX(`| genre = [[${n % 2 ? "Indie rock" : "Hip hop music|Hip hop"}]]`);
  };
  const w = wikipedia({ "List of 2026 albums": table(list), "List of 2025 albums": table([row("2025-12-20", "Z", "Old", "Pop")]) }, page);
  try {
    assert.equal(await stylesFill(store, web, NOW, QUICK), null, "no list, nothing to read");
    await arrivalsLoad(store, web, NOW, { build: true });
    const got = await stylesFill(store, web, NOW, QUICK);
    assert.deepEqual(got, { styles: 130, found: 128, left: 0 });
    assert.deepEqual(w.asked.map((t) => t.length), [50, 50, 30]);
    assert.ok(!w.asked.flat().includes("Written") && !w.asked.flat().includes(""), "only albums with no genre written, and a page to read");
    assert.match(w.asked[0][0], /^Act \d+ \(band\)$/);
    assert.equal(w.asked[0].every((t) => Number(/Act (\d+)/.exec(t)[1]) % 11 >= 6), true, "the newest months first");
    const kept = store.kept.get("arrivals:styles");
    assert.equal(kept.g["Act 7 (band)"], "indie rock");
    assert.equal(kept.g["Act 5 (band)"], "ska", "a redirect is followed");
    assert.equal(kept.g["Act 3 (band)"], undefined);
    assert.ok(kept.miss["Act 3 (band)"] && kept.miss["Act 4 (band)"], "the two with none are remembered as asked");
    // Nothing is asked twice; an act with none is asked again after a month.
    assert.equal(await stylesFill(store, web, NOW + DAY, QUICK), null);
    assert.equal(w.asked.length, 3);
    assert.deepEqual(await stylesFill(store, web, NOW + 31 * DAY, QUICK), { styles: 2, found: 0, left: 0 });
    // The slice writes the act's styles where the list wrote none.
    const s = arrivalsSlice((await arrivalsLoad(store, web, NOW)).rows, { now: NOW, seed: "s", words: "hip-hop", styles: kept.g });
    assert.equal(s.albums.filter((l) => l.endsWith("· hip hop")).length, 30);
    assert.match(s.note, /30 of these are filed under the style asked for\.$/);
  } finally { w.restore(); sp.restore(); }
});

test("five calls a run, runs five minutes apart, and a Wikipedia that stops answering waits an hour with what was read kept", async () => {
  const store = makeStore();
  const sp = installFetch({});
  const list = Array.from({ length: 420 }, (_, i) => row("2026-11-10", `Act ${i}`, `Album ${i}`, "", "L", `Act ${i}`));
  const w = wikipedia({ "List of 2026 albums": table(list), "List of 2025 albums": table([row("2025-12-20", "Z", "Old", "Pop")]) }, () => BOX("| genre = [[Folk music|Folk]]"));
  const MIN = 60 * 1000;
  try {
    await arrivalsLoad(store, web, NOW, { build: true });
    assert.deepEqual(await stylesFill(store, web, NOW, QUICK), { styles: 250, found: 250, left: 170 });
    assert.equal(w.asked.length, 5);
    assert.equal(await stylesFill(store, web, NOW + 4 * MIN, QUICK), null, "not again inside five minutes");
    assert.equal(w.asked.length, 5);
    // The next run: Wikipedia refuses its second call.
    let n = 0;
    const inner = globalThis.fetch;
    globalThis.fetch = async (u, init) => (String(u).includes("action=query") && ++n === 2 ? new Response("You are making too many requests", { status: 429 }) : inner(u, init));
    const got = await stylesFill(store, web, NOW + 6 * MIN, QUICK);
    globalThis.fetch = inner;
    assert.deepEqual(got, { styles: 50, found: 50, left: 120, failed: true });
    assert.equal(Object.keys(store.kept.get("arrivals:styles").g).length, 300);
    assert.equal(await stylesFill(store, web, NOW + 30 * MIN, QUICK), null, "not inside the hour");
    assert.deepEqual(await stylesFill(store, web, NOW + 70 * MIN, QUICK), { styles: 120, found: 120, left: 0 });
    // The styles do not outlive their albums: a list read again without an act drops it.
    await store.put("arrivals:2026", { at: NOW, rows: [...list.slice(0, 10), row("2026-11-30", "New One", "Debut", "", "L", "New One")] });
    await stylesFill(store, web, NOW + 2 * DAY, QUICK);
    assert.deepEqual(Object.keys(store.kept.get("arrivals:styles").g).sort(), [...list.slice(0, 10).map((r) => r[5]), "New One"].sort());
  } finally { w.restore(); sp.restore(); }
});

test("a batch Wikipedia answers in parts is read whole, and every call of a run is paced", async () => {
  const store = makeStore();
  const sp = installFetch({});
  const list = Array.from({ length: 300 }, (_, i) => row("2026-11-10", `Act ${i}`, `Album ${i}`, "", "L", `Act ${i}`));
  const w = wikipedia({ "List of 2026 albums": table(list), "List of 2025 albums": table([row("2025-12-20", "Z", "Old", "Pop")]) });
  // Every batch comes in two parts: the first half of its pages, then the rest.
  const at = [];
  const inner = globalThis.fetch;
  globalThis.fetch = async (u, init) => {
    const url = new URL(String(u));
    if (url.searchParams.get("action") !== "query") return inner(u, init);
    at.push(Date.now());
    const titles = url.searchParams.get("titles").split("|"), second = url.searchParams.get("rvcontinue") === "part-2";
    const page = (t) => ({ title: t, revisions: [{ slots: { main: { content: BOX("| genre = [[Dub music|Dub]]") } } }] });
    const half = Math.ceil(titles.length / 2);
    return Response.json(second ? { query: { pages: titles.slice(half).map(page) } }
      : { continue: { rvcontinue: "part-2", continue: "||" }, query: { pages: [...titles.slice(0, half).map(page), ...titles.slice(half).map((t) => ({ title: t }))] } });
  };
  try {
    await arrivalsLoad(store, web, NOW, { build: true });
    const got = await stylesFill(store, web, NOW, { pauseMs: 25 });
    // Five calls a run, and a batch begun is finished: three batches of two parts.
    assert.deepEqual(got, { styles: 150, found: 150, left: 150 });
    assert.equal(at.length, 6);
    for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] >= 20, `call ${i + 1} came ${at[i] - at[i - 1]} ms after the one before`);
  } finally { globalThis.fetch = inner; w.restore(); sp.restore(); }
});

test("an act's styles keep an album out only when that is what the act mostly is", () => {
  const list = [
    row("2026-11-10", "Deathly", "A", "", "L", "Deathly"), row("2026-11-10", "Mostly", "B", "", "L", "Mostly"),
    row("2026-11-10", "Partly", "C", "", "L", "Partly"), row("2026-11-10", "Shredder", "D", "", "L", "Shredder"),
    row("2026-11-10", "Composer", "E", "", "L", "Composer"), row("2026-11-10", "Country Comic", "F", "", "L", "Country Comic"),
    row("2026-11-10", "Gone Soft", "G", "Folk", "L", "Deathly"),
  ];
  const styles = { Deathly: "blackened deathcore, symphonic deathcore", Mostly: "symphonic metal, death metal", Partly: "progressive metalcore, thall, djent, deathcore",
    Shredder: "neoclassical metal, heavy metal", Composer: "minimalist music, film score, contemporary classical music, new-age music",
    "Country Comic": "country, outlaw country, country rock, comedy" };
  const s = arrivalsSlice(list, { now: NOW, seed: "x", styles });
  const names = s.albums.map((l) => l.split(" · ")[1]).sort();
  assert.deepEqual(names, ["Country Comic", "Gone Soft", "Partly", "Shredder"]);
  assert.ok(s.albums.some((l) => l.endsWith("· Folk")), "the album's own genre stands before its act's");
  // Without the styles, nothing says so and all seven stay for the DJ to tell.
  assert.equal(arrivalsSlice(list, { now: NOW, seed: "x" }).albums.length, 7);
});

test("the upkeep does one piece of work a run: a year due first, else the styles, and never two runs at once", async () => {
  const store = makeStore();
  await moreRead(store, NOW + 9 * DAY);
  const sp = installFetch({});
  const list = Array.from({ length: 20 }, (_, i) => row("2026-11-10", `Act ${i}`, `Album ${i}`, "", "L", `Act ${i}`));
  const w = wikipedia({ "List of 2026 albums": table(list), "List of 2025 albums": table([row("2025-12-20", "Z", "Old", "Pop")]) }, () => BOX("| genre = [[Soul music|Soul]]"));
  try {
    assert.equal((await arrivalsUpkeep(store, web, NOW, QUICK)).year, 2026, "a year never read is the first work");
    assert.equal((await arrivalsUpkeep(store, web, NOW + 1, QUICK)).year, 2025);
    assert.deepEqual(await arrivalsUpkeep(store, web, NOW + 2, QUICK), { styles: 20, found: 20, left: 0 });
    assert.equal(await arrivalsUpkeep(store, web, NOW + 3, QUICK), null, "nothing due");
    // A run in flight keeps a second one out, and the mark lapses by itself.
    const later = NOW + 9 * DAY;
    await store.put("arrivals:busy", later);
    assert.equal(await arrivalsUpkeep(store, web, later + 60 * 1000, QUICK), null, "a list a week old is due, but a run is in flight");
    assert.equal((await arrivalsUpkeep(store, web, later + 3 * 60 * 1000, QUICK)).ok, true, "the mark has lapsed: the list is read again");
  } finally { w.restore(); sp.restore(); }
});

test("only New Arrivals gets a slice, and the house builds the list for its first job", async () => {
  const env = makeEnv();
  const sp = installFetch({});
  const w = wikipedia((title) => (title === "List of 2026 albums" ? table(LIST.filter((r) => r[0].startsWith("2026")))
    : title === "List of 2025 albums" ? table([row("2025-12-20", "Z", "Old")]) : null));
  try {
    assert.equal(await arrivalsFor(env, "hank", { seed: "x", now: NOW }), null);
    assert.equal(w.heard.length, 0);
    const s = await arrivalsFor(env, ARRIVALS_DJ, { seed: "x", now: NOW });
    assert.equal(s.albums.length, 36);
    // The "How new" dial narrows it.
    const tuned = { ...env, DJ_TUNING: JSON.stringify({ "new-arrivals": { recent: "season" } }) };
    assert.match((await arrivalsFor(tuned, ARRIVALS_DJ, { seed: "x", now: NOW })).note, /last three months/);
    // get_dj carries it, with the ask's words.
    const dj = await callTool(env, "get_dj", { name: "New Arrivals", ask: "an hour, only jazz" });
    assert.ok(dj.arrivals.albums.length > 10);
    assert.equal((await callTool(env, "get_dj", { name: "Hank" })).arrivals, undefined);
    // The list is the station object's: the Worker holds no copy of it.
    assert.equal(await env.PROGRAMS.get("arrivals:2026"), null);
    // The watch's look: nothing due while the copy is fresh, one year read again after a week.
    // (The three other lists are not to be had here: asked once each, then left alone.)
    for (let i = 0; i < 4; i++) {
      const more = await arrivalsWatch(env, NOW + DAY);
      assert.equal(more?.ok, false);
      assert.ok(more.source && more.why === "not read");
    }
    const heard = w.heard.length;
    assert.equal(await arrivalsWatch(env, NOW + DAY), null);
    assert.equal(w.heard.length, heard);
    const again = await arrivalsWatch(env, NOW + ARRIVALS_STALE_MS + 1000);
    assert.ok(again && typeof again.ok === "boolean");
    assert.ok(w.heard.length > heard);
    // A house with no station object goes without, and says nothing.
    assert.equal(await arrivalsFor({ ...env, STATION: undefined }, ARRIVALS_DJ, { seed: "x", now: NOW }), null);
    assert.equal(await arrivalsWatch({ ...env, STATION: undefined }, NOW), null);
  } finally { w.restore(); sp.restore(); }
});

test("the object's two ops, and anything else refused", async () => {
  const store = makeStore();
  await moreRead(store);
  const sp = installFetch({});
  const w = wikipedia((title) => (title === "List of 2026 albums" ? table(LIST.filter((r) => r[0].startsWith("2026")))
    : title === "List of 2025 albums" ? table([row("2025-12-20", "Z", "Old")]) : null));
  try {
    const got = await arrivalsOp(store, web, "arrivals-slice", { recent: "season", words: "jazz", avoid: ["Recent 1 — A Song"], seed: "j" }, NOW);
    assert.equal(got.ok, true);
    assert.match(got.slice.note, /last three months/);
    assert.ok(!got.slice.albums.some((l) => / · Recent 1 · /.test(l)));
    assert.ok(store.kept.get("arrivals:2026").rows.length > 100, "kept as rows, in the object's storage");
    assert.deepEqual(await arrivalsOp(store, web, "arrivals-refresh", {}, NOW + DAY), { ok: true, did: null });
    assert.equal((await arrivalsOp(store, web, "arrivals-drop", {}, NOW)).ok, false);
    // Args of the wrong shape are read as none.
    assert.equal((await arrivalsOp(store, web, "arrivals-slice", { avoid: "x", words: 7, recent: null }, NOW)).slice.albums.length, 36);
  } finally { w.restore(); sp.restore(); }
});

test("a slice is cut from the list as it stands, and sets the upkeep going behind its answer", async () => {
  const store = makeStore();
  const sp = installFetch({});
  const list = Array.from({ length: 60 }, (_, i) => row("2026-11-10", `Act ${i}`, `Album ${i}`, "", "L", `Act ${i}`));
  const w = wikipedia({ "List of 2026 albums": table(list), "List of 2025 albums": table([row("2025-12-20", "Z", "Old", "Pop")]) }, () => BOX("| genre = [[Reggae]]"));
  try {
    const later = [];
    const first = await arrivalsOp(store, web, "arrivals-slice", { seed: "a" }, NOW, { after: (work) => later.push(work), ...QUICK });
    assert.ok(first.slice.albums.every((l) => !l.endsWith("· reggae")), "the first slice does not wait for the styles");
    assert.equal(later.length, 1);
    await Promise.all(later);
    assert.equal(Object.keys(store.kept.get("arrivals:styles").g).length, 60);
    const second = await arrivalsOp(store, web, "arrivals-slice", { seed: "a" }, NOW + 1000, { after: (work) => later.push(work), ...QUICK });
    assert.ok(second.slice.albums.filter((l) => l.endsWith("· reggae")).length >= 30, "the next one has them");
    // With nobody to take the work on (no `after`), a slice starts none.
    const calls = w.asked.length;
    await arrivalsOp(makeStore(), web, "arrivals-slice", { seed: "a" }, NOW);
    assert.equal(w.asked.length, calls);
    // The watch's look does the same work and says what it did.
    const bare = makeStore();
    await arrivalsLoad(bare, web, NOW, { build: true });
    assert.deepEqual(await arrivalsOp(bare, web, "arrivals-refresh", {}, NOW, QUICK), { ok: true, did: { styles: 60, found: 60, left: 0 } });
  } finally { w.restore(); sp.restore(); }
});

test("the house counts the release dates of a set for New Arrivals", () => {
  const spacing = PERSONAS["new-arrivals"].spacing;
  const t = (n, released) => ({ uri: `spotify:track:${n}`, lead: `Act ${n}`, title: `Song ${n}`, album: `Album ${n}`, ms: 200000, ...(released ? { released } : {}) });
  const set = [t(1, "2026-11-06"), t(2, "2024-05-01"), t(3, "2025-12-01"), t(4), t(5, "2025"), t(6, "2025-11"), t(7, "2024")];
  const breaks = setBreaks(set, spacing, { now: NOW });
  assert.equal(breaks.length, 1);
  assert.match(breaks[0], /^songs 2 \("Song 2", 2024-05-01\), 7 \("Song 7", 2024\) are from albums older than twelve months$/);
  // A date known only to the year or the month counts as its last day; a
  // week's grace; a song with no date is not counted.
  assert.deepEqual(setBreaks([t(1, "2025-12-01"), t(2, "2025"), t(3)], spacing, { now: NOW }), []);
  assert.match(setBreaks([t(1, "2025-11-20")], spacing, { now: NOW })[0], /song 1 \("Song 1", 2025-11-20\) is from an album older than twelve months/);
  // Nobody else's sets are counted by date.
  assert.deepEqual(setBreaks(set, PERSONAS.sessions.spacing, { now: NOW }), []);
  // Tuned to the month, the house counts the month.
  const env = { DJ_TUNING: JSON.stringify({ "new-arrivals": { recent: "month" } }) };
  const tuned = tunedSpacing(env, { key: "new-arrivals", ...PERSONAS["new-arrivals"] });
  assert.equal(tuned.newWithinDays, 31);
  assert.match(tuned.say, /the last month \(the listener's tuning\)/);
  assert.match(setBreaks([t(1, "2026-09-01")], tuned, { now: NOW })[0], /older than 31 days/);
});

test("New Arrivals is on the roster, with every table a DJ needs", () => {
  const p = PERSONAS["new-arrivals"];
  assert.equal(p.name, "New Arrivals");
  assert.ok(ROSTER["new-arrivals"], "it can hold a preset");
  assert.ok(DJ_ASKS["new-arrivals"].asks.length === 3 && DJ_ASKS["new-arrivals"].not_for);
  assert.ok(GLANCE["new-arrivals"] && TUNE["new-arrivals"] && WHICH["new-arrivals"]);
  assert.ok(WHICH_SCRIPTS.some((s) => s.id === WHICH["new-arrivals"].script));
  assert.ok(WHICH_NEEDS.some(([, djs]) => djs.includes("new-arrivals")));
  assert.equal(p.needsWords, undefined, "plays without being told what");
  assert.match(p.colour.field, /^#[0-9A-F]{6}$/);
});

test("its brief: the last twelve months, the list first, never a reissue, across the styles, for a room", () => {
  const b = PERSONAS["new-arrivals"].brief;
  assert.match(b, /PROGRAMS BY the release date[^]*last twelve months[^]*two songs in three come from the last three months/);
  assert.match(b, /THE ARRIVALS LIST COMES WITH THE JOB \(`arrivals`\)[^]*Pick from it first/);
  assert.match(b, /CHECK EVERY SONG'S `released`/);
  assert.match(b, /NEVER a reissue, a remaster[^]*compilation[^]*demos, outtakes[^]*live album of old songs/);
  for (const style of ["rock and indie", "pop", "hip-hop", "R&B", "country, folk and Americana", "electronic and dance", "jazz", "metal and punk", "Latin", "reggae and African music", "blues"]) {
    assert.ok(b.includes(style), style);
  }
  assert.match(b, /At least six styles in an hour[^]*no style more than a quarter/);
  assert.match(b, /NEVER the extreme end of a style: death metal, black metal, grindcore/);
  assert.match(b, /NEVER classical, opera or a film score\. NEVER free jazz/);
  assert.match(b, /Explicit lyrics are allowed/);
  assert.match(b, /no artist more than once an hour/);
});

test("its dials: how new in place of the years, its styles, hits, same artist, genres", () => {
  const dials = dialsOf("new-arrivals");
  assert.deepEqual(dials.map((d) => [d.name, d.labels, d.own]), [
    ["How new", ["This month", "Three months", "The year"], "year"],
    // A choice, not a slider: its own tests are in arrivals-styles.test.js.
    ["Styles", undefined, undefined],
    ["Hits", ["A few", "Half", "Mostly"], "half"],
    ["Same artist", ["Any", "Sometimes", "Rarely"], "rarely"],
    ["Genres", ["Close", "Drift", "Anywhere"], "anywhere"],
  ]);
  const env = { DJ_TUNING: JSON.stringify({ "new-arrivals": { recent: "season", drift: "close" } }) };
  assert.match(tuningWords(env, "new-arrivals"), /HOW NEW: three months\. Only albums that came out in the last three months[^]*GENRES: close/);
  assert.equal(tuningSummary(env, "new-arrivals"), "the last three months, one family of genres");
  assert.equal(tuningWords({}, "new-arrivals"), null, "on its own stops it sends no words");
});

test("Talk and the tools send an ask for new music to New Arrivals", () => {
  const p = backendPrompt({ devices: ["Pro Plus"], defaultDevice: "Pro Plus", endless: [{ name: "Vibe", btn: 9 }] });
  assert.match(p, /WHAT IS NEW[^]*is New Arrivals: play_endless with dj "New Arrivals"/);
  const play = TOOLS.find((t) => t.name === "play_endless");
  assert.match(play.description, /WHAT IS NEW[^]*is New Arrivals/);
});
