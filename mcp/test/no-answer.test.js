// NO ANSWER IS NOT "NOTHING THERE" (2026-12-24): a Wikipedia, Wikidata or
// MusicBrainz that was busy for a moment left a song without its article for
// ninety days, and an artist's folder without their groups for half a year.
import { test } from "node:test";
import assert from "node:assert/strict";

import { artistArticle, lookUpAndKeep, songFacts } from "../musicbrainz.js";
import { makeEnv } from "./harness.js";

const HOURS = 6 * 3600, SONG = { title: "Call Me", artist: "Al Green", album: "Call Me" };
// `down`: the sites not answering, by a piece of their address.
function sites() {
  const inner = globalThis.fetch, down = new Set();
  globalThis.fetch = async (u) => {
    const url = decodeURIComponent(String(u));
    if ([...down].some((d) => url.includes(d))) return new Response("busy", { status: 503 });
    if (url.includes("/ws/2/isrc/")) return new Response("{}", { status: 404 });
    if (url.includes("/ws/2/recording?")) return Response.json({ recordings: [{ id: "rec", score: 100 }] });
    if (url.includes("/ws/2/recording/rec")) return Response.json({ id: "rec", relations: [{ "target-type": "work", type: "performance", work: { title: "Call Me", relations: [
      { "target-type": "artist", type: "writer", artist: { name: "Al Green" } }, { "target-type": "url", url: { resource: "https://www.wikidata.org/wiki/Q1" } }] } }] });
    if (url.includes("/ws/2/artist?")) return Response.json({ artists: [{ id: "al", score: 100, name: "Al Green" }] });
    if (url.includes("/ws/2/artist/al")) return Response.json({ aliases: [], relations: [{ type: "member of band", direction: "forward", artist: { id: "mates", name: "Al Green & the Soul Mates" } },
      { url: { resource: "https://www.wikidata.org/wiki/Q1" } }] });
    if (url.includes("/ws/2/release-group")) return Response.json({ "release-groups": [{ title: "Call Me", "first-release-date": "1973" }] });
    if (url.includes("wikidata.org")) return Response.json({ entities: { Q1: { sitelinks: { enwiki: { title: "Call Me" } } } } });
    if (url.includes("page/summary")) return Response.json({ type: "standard", title: "Call Me", extract: "A song by the American singer Al Green." });
    return Response.json({ query: { search: [] } });
  };
  return { down, restore: () => { globalThis.fetch = inner; } };
}
function house() {
  const e = { ...makeEnv(), ARTIST_LOOKUP: "on", __mbSleep: async () => {} }, ttls = {}, put = e.PROGRAMS.put.bind(e.PROGRAMS);
  e.PROGRAMS.put = async (k, v, o) => { ttls[k.split(":")[0]] = o?.expirationTtl; return put(k, v, o); };
  return { e, ttls };
}

test("a song whose article could not be read is kept for hours, not months; with everything up, for months", async () => {
  const s = sites();
  try {
    for (const site of ["wikipedia.org", "wikidata.org"]) {
      s.down.clear(); s.down.add(site);
      const { e, ttls } = house();
      const f = await songFacts(e, "US2HK0914201", 0, SONG);
      assert.deepEqual(f.writers, ["Al Green"]); assert.equal(f.wiki, null);
      assert.equal(ttls.songfacts, HOURS, site);
    }
    s.down.clear();
    const { e, ttls } = house();
    assert.equal((await songFacts(e, "US2HK0914201", 0, SONG)).wiki.title, "Call Me");
    assert.equal(ttls.songfacts, 90 * 86400);
  } finally { s.restore(); }
});

test("a name search MusicBrainz did not answer is not \"nobody knows it\", and leaves what was kept", async () => {
  const s = sites();
  try {
    s.down.add("/ws/2/recording?");
    let { e, ttls } = house();
    assert.equal(await songFacts(e, "US2HK0914201", 0, SONG), null);
    assert.equal(ttls.songfacts, undefined); assert.equal(ttls.mbmiss, 900, "asked again in a quarter of an hour");
    ({ e, ttls } = house());
    const old = { writers: ["Willie Mitchell"], wiki: null };
    await e.PROGRAMS.put("songfacts:us2hk0914201", JSON.stringify({ at: 1, facts: old }));
    delete ttls.songfacts;
    assert.deepEqual(await songFacts(e, "US2HK0914201", 0, SONG), old);
    s.down.clear(); s.down.add("wikipedia.org");
    assert.deepEqual(await songFacts(e, "US2HK0914201", 0, SONG), old);
    assert.equal(ttls.songfacts, undefined, "not written over");
  } finally { s.restore(); }
});

test("the artist's article: undefined while Wikipedia is down, so no miss is kept", async () => {
  const s = sites();
  try {
    s.down.add("wikipedia.org");
    assert.equal(await artistArticle(house().e, "Al Green"), undefined);
    s.down.clear();
    assert.equal((await artistArticle(house().e, "Al Green")).title, "Call Me");
  } finally { s.restore(); }
});

test("a folder made without the artist's groups is kept for hours, a whole one for months", async () => {
  const s = sites();
  try {
    s.down.add("/ws/2/artist/al");
    let { e, ttls } = house();
    const part = await lookUpAndKeep(e, "Al Green");
    assert.deepEqual(part.names, ["Al Green"]); assert.equal(part.soon, undefined);
    assert.equal(ttls.research, HOURS);
    s.down.clear();
    ({ e, ttls } = house());
    assert.deepEqual((await lookUpAndKeep(e, "Al Green")).names, ["Al Green", "Al Green & the Soul Mates"]);
    assert.equal(ttls.research, 180 * 86400);
  } finally { s.restore(); }
});
