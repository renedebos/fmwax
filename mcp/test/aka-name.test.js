// AN ACT SPOTIFY NAMES TWICE (musicbrainz.js actName; the owner, 2026-12-20:
// "God Can" by "The Staples aka The Staple Singers" had an empty About this
// song, and: "how will you handle the special aka? that is a real band name").
import { test } from "node:test";
import assert from "node:assert/strict";

import worker from "../worker.js";
import { actName, akaHalves } from "../musicbrainz.js";
import { makeEnv } from "./harness.js";

const STAPLES = "The Staples aka The Staple Singers";
const SINGERS = { id: "3d49e36a", score: 100, name: "The Staple Singers", aliases: [{ name: "The Staples" }, { name: "Staples" }] };
const SHOP = { id: "shop", score: 100, name: "Staples" };

// MusicBrainz and the Guardian, faked: every address heard is kept.
function net({ artists = {}, recordingsBy = {}, busy = false } = {}) {
  const real = globalThis.fetch, heard = [];
  globalThis.fetch = async (u) => {
    // The Guardian's address writes a space as "+".
    const url = decodeURIComponent(String(u).replace(/\+/g, " ")); heard.push(url);
    if (url.includes("musicbrainz.org") && busy) return Response.json({ error: "busy" }, { status: 503 });
    if (url.includes("/ws/2/artist?")) {
      const asked = url.match(/artist:"([^"]*)" OR alias:"([^"]*)"/) ?? url.match(/artist:"([^"]*)"/);
      return Response.json({ artists: artists[asked?.[1]] ?? [] });
    }
    if (url.includes("/ws/2/recording?")) return Response.json({ count: recordingsBy[url.match(/arid:([\w-]+)/)?.[1]] ?? 0, recordings: [] });
    if (url.includes("content.guardianapis.com/tags")) return Response.json({ response: { status: "ok", results: [] } });
    if (url.includes("content.guardianapis.com/search")) return Response.json({ response: { status: "ok", results: url.includes('"The Staple Singers"') ? [
      { id: "music/2015/feb/20/mavis", type: "article", sectionId: "music", webTitle: "The Staple Singers: ‘We sang for Dr King’",
        webPublicationDate: "2015-02-20T08:00:00Z", fields: { wordcount: "1800" }, tags: [{ id: "tone/interview" }] }] : [] } });
    return new Response("{}", { status: 404 });
  };
  return { heard, mb: () => heard.filter((u) => u.includes("musicbrainz.org")), done: () => { globalThis.fetch = real; } };
}
const env = (more = {}) => ({ ...makeEnv(), ARTIST_LOOKUP: "on", __mbSleep: async () => {}, ...more });

test("a name is only taken apart where aka stands between two names", () => {
  assert.deepEqual(akaHalves(STAPLES), ["The Staples", "The Staple Singers"]);
  assert.deepEqual(akaHalves("Kool Keith a.k.a. Dr. Octagon"), ["Kool Keith", "Dr. Octagon"]);
  assert.deepEqual(akaHalves("The Staples (AKA The Staple Singers)"), ["The Staples", "The Staple Singers"]);
  for (const whole of ["The Special AKA", "The Special A.K.A.", "Special AKA", "Aka Moon", "AKA", "Akala", "Chaka Khan", "The Staple Singers", ""]) {
    assert.deepEqual(akaHalves(whole), [], whole);
  }
});

test("The Special AKA and Aka Moon stay whole, and cost no call and no read", async () => {
  const f = net({ artists: { "The Special": [{ id: "x", score: 100, name: "The Special" }] }, recordingsBy: { x: 1 } });
  try {
    const e = env();
    for (const whole of ["The Special AKA", "Aka Moon", "The Special AKA, Rhoda Dakar", "The Staple Singers"]) {
      assert.equal(await actName(e, whole, { title: "Nelson Mandela" }), whole);
    }
    assert.equal(f.heard.length, 0);
  } finally { f.done(); }
});

test("The Staples aka The Staple Singers: the act that recorded the song, by MusicBrainz's own name, kept", async () => {
  const f = net({ artists: { "The Staples": [SINGERS, SHOP] }, recordingsBy: { "3d49e36a": 1, shop: 1 } });
  try {
    const e = env();
    assert.equal(await actName(e, STAPLES, { title: "God Can - Remastered" }), "The Staple Singers");
    const asked = f.mb();
    assert.equal(asked.length, 3, "the whole name, one half, the song");
    assert.ok(asked[0].includes(`artist:"${STAPLES}" OR alias:"${STAPLES}"`), "the whole name first");
    assert.ok(asked[1].includes('artist:"The Staples" OR alias:"The Staples"'), "a half, by name or other name");
    assert.ok(asked[2].includes('recording:"God Can" AND arid:3d49e36a'), "the song, by that act");
    assert.ok(!asked.some((u) => u.includes("arid:shop")), "an act merely called Staples is not the half asked for");
    // Kept by the name: another song, the rest of the line, and a look that may not call.
    assert.equal(await actName(e, `${STAPLES}, Mavis Staples`, { title: "Another Song" }), "The Staple Singers, Mavis Staples");
    assert.equal(await actName(e, STAPLES, { keptOnly: true }), "The Staple Singers");
    assert.equal(f.mb().length, 3, "asked once");
  } finally { f.done(); }
});

test("a half nobody proves leaves the name as Spotify gave it", async () => {
  // An act of the half's name that never recorded the song is not taken.
  const f = net({ artists: { "The Staples": [SINGERS], "The Staple Singers": [SINGERS] }, recordingsBy: {} });
  try {
    const e = env();
    assert.equal(await actName(e, STAPLES, { title: "Somebody Else's Song" }), STAPLES);
    const n = f.mb().length;
    assert.equal(await actName(e, STAPLES, { title: "Somebody Else's Song" }), STAPLES);
    assert.equal(f.mb().length, n, "not asked again for that song");
    // No song to prove it by, or a look that may not call: nothing asked.
    assert.equal(await actName(env(), STAPLES), STAPLES);
    assert.equal(await actName(env(), STAPLES, { title: "God Can", keptOnly: true }), STAPLES);
    assert.equal(f.mb().length, n);
  } finally { f.done(); }
});

test("a whole name MusicBrainz knows is never taken apart", async () => {
  const whole = "Dr. Octagon aka Kool Keith";
  const f = net({ artists: { [whole]: [{ id: "w", score: 100, name: whole }], "Kool Keith": [{ id: "k", score: 100, name: "Kool Keith" }] }, recordingsBy: { k: 1 } });
  try {
    const e = env();
    assert.equal(await actName(e, whole, { title: "Blue Flowers" }), whole);
    assert.equal(await actName(e, whole, { title: "Blue Flowers" }), whole);
    assert.equal(f.mb().length, 1, "the whole name, once");
  } finally { f.done(); }
});

test("MusicBrainz not answering, or the lookup off: the name as given", async () => {
  const f = net({ busy: true });
  try {
    assert.equal(await actName(env(), STAPLES, { title: "God Can" }), STAPLES);
    const n = f.mb().length;
    assert.equal(await actName(env({ ARTIST_LOOKUP: "off" }), STAPLES, { title: "God Can" }), STAPLES);
    assert.equal(f.mb().length, n);
  } finally { f.done(); }
});

test("the TV's song door asks the Guardian for the act's one name, and Read more opens that list", async () => {
  const KEY = "abcdefabcdefabcdefabcdef";
  const e = env({ PROGRAM_LIBRARY_KEY: KEY, GUARDIAN_KEY: "0123456789abcdef0123" });
  const f = net({ artists: { "The Staples": [SINGERS] }, recordingsBy: { "3d49e36a": 1 } });
  const get = (path) => worker.fetch(new Request(`https://x.test/buttons/${KEY}${path}`), e, { waitUntil() {} });
  try {
    const song = await (await get(`/tv/song?uri=x&t=${encodeURIComponent("God Can")}&a=${encodeURIComponent(STAPLES)}`)).json();
    assert.deepEqual(song.read, { name: "The Staple Singers", n: 1 });
    const guardian = f.heard.filter((u) => u.includes("guardianapis.com"));
    assert.ok(guardian.length && guardian.every((u) => u.includes('"The Staple Singers"')), "never asked for the doubled name");
    const list = await (await get(`/tv/read?a=${encodeURIComponent(STAPLES)}&t=${encodeURIComponent("God Can")}`)).text();
    assert.match(list, /We sang for Dr King/);
    // The phone's About view, the same.
    assert.match(await (await get(`/about?t=${encodeURIComponent("God Can")}&a=${encodeURIComponent(STAPLES)}`)).text(), /Staple Singers/);
  } finally { f.done(); }
});
