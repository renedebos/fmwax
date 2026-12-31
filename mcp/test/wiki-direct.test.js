// WIKIPEDIA WITHOUT MUSICBRAINZ (2026-12-31, the owner: a New Arrivals song
// with "quite a few guardian articles but nothing from wikipedia"). Every
// Wikipedia text was found through MusicBrainz, which was refusing two calls
// in three; Wikipedia had the album and the band all along.
import { test } from "node:test";
import assert from "node:assert/strict";

import { artistArticleDirect, songFacts } from "../musicbrainz.js";
import { artistNote } from "../songextra.js";
import { makeEnv } from "./harness.js";

const HOURS = 6 * 3600;
const SONG = { title: "The Good Life", artist: "Sleaford Mods, Gwendoline Christie, BIG SPECIAL", album: "The Demise Of Planet X" };
const BAND = `Sleaford Mods are an English post-punk music duo, formed in 2007 in Nottingham. ${"They are known for their minimalist style. ".repeat(8)}`;
const PAGES = {
  "The Demise of Planet X": "The Demise of Planet X is the 13th studio album by the English duo Sleaford Mods, released in 2026.",
  "Sleaford Mods": BAND,
};
// `hits(q)` answers Wikipedia's search; MusicBrainz is busy throughout.
// `data`: Wikidata's entries by the name searched, [id, label, description, article].
function sites({ data = {}, dataDown = false, pages = PAGES, hits = () => ["The Demise of Planet X", "Sleaford Mods"], wikiDown = false } = {}) {
  const inner = globalThis.fetch, asked = [];
  globalThis.fetch = async (u) => {
    const url = new URL(String(u));
    if (url.hostname === "musicbrainz.org" || (wikiDown && url.hostname === "en.wikipedia.org")) return new Response("busy", { status: 503 });
    if (url.hostname === "www.wikidata.org") {
      if (dataDown) return new Response("busy", { status: 429 });
      const all = Object.values(data).flat();
      if (url.searchParams.get("action") === "wbsearchentities") {
        return Response.json({ search: (data[url.searchParams.get("search")] ?? []).map(([id, label, description]) => ({ id, label, description })) });
      }
      const id = url.searchParams.get("ids"), title = all.find((x) => x[0] === id)?.[3];
      return Response.json({ entities: { [id]: { sitelinks: title ? { enwiki: { title } } : {} } } });
    }
    if (url.pathname.startsWith("/api/rest_v1/page/summary/")) {
      const title = decodeURIComponent(url.pathname.split("/").pop()).replace(/_/g, " ");
      return pages[title] ? Response.json({ type: "standard", title, extract: pages[title] }) : new Response("{}", { status: 404 });
    }
    const q = url.searchParams.get("srsearch"); asked.push(q);
    return Response.json({ query: { search: hits(q).map((title) => ({ title })) } });
  };
  return { asked, restore: () => { globalThis.fetch = inner; } };
}
function house() {
  const e = { ...makeEnv(), ARTIST_LOOKUP: "on", __mbSleep: async () => {} }, ttls = {}, put = e.PROGRAMS.put.bind(e.PROGRAMS);
  e.PROGRAMS.put = async (k, v, o) => { ttls[k] = o?.expirationTtl; return put(k, v, o); };
  return { e, ttls };
}
const ttlOf = (ttls, start) => Object.entries(ttls).find(([k]) => k.startsWith(start))?.[1];

test("MusicBrainz busy: the album's article comes from Wikipedia itself, kept for hours so the writers still follow", async () => {
  const s = sites();
  try {
    const { e, ttls } = house();
    const f = await songFacts(e, "GBCVZ2500195", 0, SONG);
    assert.equal(f.albumWiki.title, "The Demise of Planet X");
    assert.equal(f.albumWiki.album, "The Demise Of Planet X");
    assert.deepEqual(f.writers, []);
    assert.equal(ttlOf(ttls, "songfacts:"), HOURS);
    assert.equal(ttlOf(ttls, "mbmiss:"), undefined, "no mark that would hide it");
    assert.equal((await songFacts(e, "GBCVZ2500195", 0, { ...SONG, keptOnly: true })).albumWiki.title, "The Demise of Planet X", "in the page's first answer the next time");
  } finally { s.restore(); }
});

test("nothing on Wikipedia, Wikipedia down too, or a collection: as before, asked again in a quarter of an hour", async () => {
  for (const [opts, song] of [[{ hits: () => [] }, SONG], [{ wikiDown: true }, SONG], [{}, { ...SONG, album: "Greatest Hits" }]]) {
    const s = sites(opts);
    try {
      const { e, ttls } = house();
      assert.equal(await songFacts(e, "GBCVZ2500195", 0, song), null);
      assert.equal(ttlOf(ttls, "songfacts:"), undefined); assert.equal(ttlOf(ttls, "mbmiss:"), 900);
    } finally { s.restore(); }
  }
});

test("the artist's story too, past the guests in the name, kept for hours", async () => {
  const s = sites();
  try {
    const { e, ttls } = house();
    const n = await artistNote(e, SONG.artist, SONG);
    assert.equal(n.wiki, "Sleaford Mods"); assert.equal(n.from, "wikipedia"); assert.equal(n.soon, undefined);
    assert.equal(ttlOf(ttls, "artistnote2:"), HOURS);
    assert.ok(s.asked.includes('intitle:"Sleaford Mods" "The Demise Of Planet X"'), s.asked.join(" / "));
  } finally { s.restore(); }
});

test("never another act's: the very name, one article only, a music act, and a proof worth the name", async () => {
  const ace = { "Ace (band)": "Ace were a British rock band.", "Ace (disambiguation)": "Ace may be many.", "Ace of Base": "Ace of Base is a Swedish pop group.", "Ace (film)": "Ace is a film about a band.", Ace: "An ace is a playing card." };
  const ask = async (hits, name, song) => {
    const s = sites({ pages: ace, hits: () => hits });
    try { return { got: await artistArticleDirect(house().e, name, song), asked: s.asked }; } finally { s.restore(); }
  };
  const song = { title: "Time Ain't Long", album: "Five-A-Side" };
  assert.equal((await ask(["Ace of Base", "Ace (film)", "Ace (band)"], "Ace", song)).got.artist, "Ace");
  assert.equal((await ask(["Ace of Base"], "Ace", song)).got, null, "a name that only contains it");
  assert.equal((await ask(["Ace", "Ace (band)"], "Ace", song)).got, null, "two of the name: no telling");
  assert.equal((await ask(["Ace"], "Ace", song)).got, null, "not a music act");
  const weak = await ask(["Ace (band)"], "Ace", { title: "Gold", album: "Ace" });
  assert.equal(weak.got, null); assert.deepEqual(weak.asked, [], "one word, or the act's own name, proves nothing");
});

test("Wikipedia down as well: undefined, so no miss is kept", async () => {
  const s = sites({ wikiDown: true });
  try {
    const { e, ttls } = house();
    assert.equal(await artistArticleDirect(e, "Sleaford Mods", SONG), undefined);
    assert.equal(await artistNote(e, SONG.artist, SONG), null);
    assert.equal(ttlOf(ttls, "artistnote2:"), undefined); assert.equal(ttlOf(ttls, "mbmiss:x-"), 900);
  } finally { s.restore(); }
});

const SANDS = { title: "Where Children Still Play", artist: "Christian Sands, Thomas Fonnesbæk, Rasmus Kihlberg", album: "Between Then and Now" };
const PIANIST = ["Q1", "Christian Sands", "American jazz pianist", "Christian Sands"];
const SANDS_PAGE = { "Christian Sands": "Christian Sylvester Sands is an American jazz pianist and composer." };

test("a full name by Wikidata, though the article does not name the new album", async () => {
  const s = sites({ data: { "Christian Sands": [["Q2", "Christian Sandström", "Finnish actor"], PIANIST] }, pages: SANDS_PAGE, hits: () => [] });
  try {
    const { e, ttls } = house();
    const n = await artistNote(e, SANDS.artist, SANDS);
    assert.equal(n.wiki, "Christian Sands"); assert.match(n.text, /jazz pianist/);
    assert.equal(ttlOf(ttls, "artistnote2:"), HOURS);
  } finally { s.restore(); }
});

test("Wikidata never settles it alone: several acts, one word, no article, not music", async () => {
  const ask = async (opts, name = "Christian Sands", song = SANDS) => {
    const s = sites({ pages: SANDS_PAGE, hits: () => [], ...opts });
    try { return await artistArticleDirect(house().e, name, song); } finally { s.restore(); }
  };
  const drummer = ["Q3", "Christian Sands", "Australian drummer", "Christian Sands (drummer)"];
  assert.equal(await ask({ data: { "Christian Sands": [PIANIST, drummer] } }), null, "two music acts of the name");
  assert.equal((await ask({ data: { "Christian Sands": [PIANIST, drummer] }, hits: () => ["Christian Sands"] })).title, "Christian Sands", "until one names the album");
  assert.equal((await ask({ data: { "Christian Sands": [PIANIST, ["Q4", "Christian Sands", "2019 album by a jazz band", "X"]] } })).title, "Christian Sands", "a record is not an act");
  assert.equal((await ask({ data: { "Christian Sands": [["Q7", "Christian Sands", "American pianist and film composer", "Christian Sands"]] } })).title, "Christian Sands", "a film composer is not a film");
  assert.equal(await ask({ data: { "Christian Sands": [["Q5", "Christian Sands", "Finnish politician", "Christian Sands"]] } }), null, "not a music act");
  assert.equal(await ask({ data: { "Christian Sands": [[...PIANIST.slice(0, 3), null]] }, hits: () => ["Christian Sands"] }), null, "the one act has no article: not another's");
  assert.equal(await ask({ data: { Fine: [["Q6", "Fine", "English band", "Christian Sands"]] } }, "Fine", { title: "Portal", album: "Jazz dreams" }), null, "one word is not asked there");
});

test("Wikidata down and nothing proved: no answer, never \"there is none\"", async () => {
  const s = sites({ dataDown: true, hits: () => [] });
  try { assert.equal(await artistArticleDirect(house().e, "Christian Sands", SANDS), undefined); } finally { s.restore(); }
});

test("Wikidata down: the album or song may still prove it", async () => {
  const s = sites({ dataDown: true });
  try { assert.equal((await artistArticleDirect(house().e, "Sleaford Mods", SONG)).title, "Sleaford Mods"); } finally { s.restore(); }
});
