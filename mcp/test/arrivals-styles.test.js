// STYLES FOR NEW ARRIVALS (the owner, 2026-12-30): play only, or leave out;
// the arrivals slice, the DJ's words, the counts and both Tune pages.
import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import worker from "../worker.js";
import { STYLES, STYLES_JS, cleanStyles, styleBits, stylesOf, stylesShort, styleTally } from "../arrivals-styles.js";
import { arrivalsCounts, arrivalsFor, arrivalsOp, arrivalsSlice } from "../arrivals.js";
import { cleanTuning, tuningFromForm, tuningSummary, tuningWith, tuningWords } from "../tuning.js";
import { withSettings } from "../settings.js";
import { installFetch, makeEnv, makeHouseStore } from "./harness.js";

const DAY = 86400000, NOW = Date.parse("2026-12-30T12:00:00Z"), KEY = "abcdefabcdefabcdefabcdef";
const day = (n) => new Date(NOW - n * DAY).toISOString().slice(0, 10);
const NA = "new-arrivals";
const has = (words, id) => !!(stylesOf(words).any & styleBits([id]));
const mainly = (words, id) => !!(stylesOf(words).main & styleBits([id]));
// Many of rock and hip-hop, few of jazz and blues, two unknown, three from the world chart.
const LIST = [
  ...Array.from({ length: 80 }, (_, i) => [day(1 + i), `Rocker ${i}`, `R${i}`, "indie rock", "L", ""]),
  ...Array.from({ length: 80 }, (_, i) => [day(1 + i), `Rapper ${i}`, `H${i}`, "hip-hop", "L", "", "hiphop"]),
  ...Array.from({ length: 9 }, (_, i) => [day(10 + i * 30), `Jazzer ${i}`, `J${i}`, "jazz", "L", ""]),
  ...Array.from({ length: 4 }, (_, i) => [day(20 + i * 60), `Blueser ${i}`, `B${i}`, "electric blues", "L", ""]),
  [day(5), "Mystery One", "M1", "", "L", ""], [day(6), "Mystery Two", "M2", "", "L", ""],
  ...Array.from({ length: 3 }, (_, i) => [day(15 + i), `Worlder ${i}`, `W${i}`, "world music", "L", "", "world"]),
];
const acts = (s) => (s?.albums ?? []).map((l) => l.split(" · ")[1]);
const kinds = (s) => [...new Set(acts(s).map((a) => a.split(" ")[0]))].sort();

test("an album's styles: every tile it is in, and the ones it is mostly in", () => {
  for (const [words, id] of [["hip hop", "hiphop"], ["trap", "hiphop"], ["dream pop", "rock"], ["k-pop", "pop"], ["metalcore", "punk"], ["house", "electronic"],
    ["Singer-songwriter", "folk"], ["neo soul", "soul"], ["Afrobeats", "world"], ["world music", "world"], ["bluegrass", "country"], ["dub", "reggae"],
    ["vocal jazz", "jazz"], ["Chicago blues", "blues"], ["reggaeton", "latin"]]) assert.ok(has(words, id), `${words} is ${id}`);
  for (const [words, id] of [["reggaeton", "reggae"], ["rhythm and blues", "blues"], ["dubstep", "reggae"], ["dancehall", "electronic"], ["rocksteady", "rock"],
    ["hardcore hip hop", "punk"], ["emo rap", "rock"], ["blues rock", "blues"], ["jazz rap", "jazz"], ["", "rock"]]) assert.ok(!has(words, id), `${words} is not ${id}`);
  assert.ok(has("neo soul, r&b, funk, hip hop", "hiphop") && !mainly("neo soul, r&b, funk, hip hop", "hiphop"), "touched, not mostly");
  assert.ok(mainly("hip hop, r&b, pop", "hiphop") && mainly("pop, hip hop", "hiphop"));
});

test("a choice is known styles in one order; none or all of them is no choice", () => {
  assert.deepEqual(cleanStyles({ only: ["blues", "jazz", "polka"] }), { only: ["jazz", "blues"] });
  assert.deepEqual(cleanStyles({ out: ["hiphop"] }), { out: ["hiphop"] });
  for (const v of [null, {}, { only: [] }, { only: "jazz" }, { out: STYLES.map((s) => s.id) }]) assert.equal(cleanStyles(v), null);
  assert.equal(stylesShort({ only: ["jazz", "blues"] }), "only Jazz and Blues");
  assert.equal(stylesShort({ out: ["hiphop", "punk"] }), "no Hip-hop or Punk & metal");
});

test("only: the slice holds the picked styles, evenly, and the few whose style nobody wrote", () => {
  const s = arrivalsSlice(LIST, { now: NOW, seed: "a", fence: { only: ["jazz", "blues"] } });
  assert.deepEqual(kinds(s), ["Blueser", "Jazzer", "Mystery"]);
  assert.equal(s.albums.length, 9 + 4 + 2, "short, and never filled from outside");
  assert.ok(s.albums.filter((l) => / Mystery /.test(l)).every((l) => l.endsWith("style unknown")));
  assert.match(s.note, /The listener's Styles stand: 13 of these are filed under Jazz or Blues/);
  // A big style does not crowd a small one out.
  const two = acts(arrivalsSlice(LIST, { now: NOW, seed: "a", fence: { only: ["hiphop", "jazz"] } }));
  assert.equal(two.filter((a) => a.startsWith("Jazzer")).length, 9);
  assert.ok(two.filter((a) => a.startsWith("Rapper")).length >= 15);
  assert.ok(!two.some((a) => /Rocker|Blueser/.test(a)));
  // The span still holds, and Latin brings the world chart's albums to be told.
  assert.deepEqual(kinds(arrivalsSlice(LIST, { now: NOW, seed: "a", recent: "month", fence: { only: ["blues"] } })), ["Blueser", "Mystery"]);
  assert.deepEqual(kinds(arrivalsSlice(LIST, { now: NOW, seed: "a", fence: { only: ["latin"] } })), ["Mystery", "Worlder"]);
  assert.equal(arrivalsSlice(LIST.filter((r) => r[3] === "jazz"), { now: NOW, fence: { only: ["latin"] } }), null, "nothing fits: no slice");
});

test("leave out: those styles are gone and the rest is as ever", () => {
  const s = arrivalsSlice(LIST, { now: NOW, seed: "a", fence: { out: ["hiphop", "rock"] } });
  assert.deepEqual(kinds(s), ["Blueser", "Jazzer", "Mystery", "Worlder"]);
  assert.match(s.note, /mostly Rock & indie or Hip-hop|mostly Hip-hop or Rock & indie/);
});

test("words win over the choice, and a style refused in words stays out", () => {
  const asked = acts(arrivalsSlice(LIST, { now: NOW, seed: "a", words: "only hip-hop", fence: { only: ["jazz"] } }));
  assert.ok(asked.filter((a) => a.startsWith("Rapper")).length >= 20);
  for (const words of ["endless — and no hip-hop tonight", "without any rap", "no rock or hip-hop"]) {
    assert.ok(!acts(arrivalsSlice(LIST, { now: NOW, seed: "a", words })).some((a) => a.startsWith("Rapper")), words);
  }
  const both = acts(arrivalsSlice(LIST, { now: NOW, seed: "a", words: "jazz, no hip-hop" }));
  assert.ok(both.filter((a) => a.startsWith("Jazzer")).length === 9 && !both.some((a) => a.startsWith("Rapper")));
});

test("the dial: kept, sent by either form, said to the DJ and on the page", () => {
  assert.deepEqual(cleanTuning(NA, { styles: { only: ["blues", "jazz"] } }), { styles: { only: ["jazz", "blues"] } });
  assert.deepEqual(cleanTuning("soul", { styles: { only: ["jazz"] } }), {}, "nobody else has it");
  const phone = new FormData(); phone.set("styles_how", "out"); phone.append("style", "hiphop"); phone.append("style", "punk");
  assert.deepEqual(tuningFromForm(NA, phone), { styles: { out: ["hiphop", "punk"] } });
  const tv = new FormData(); tv.set("styles_how", "only"); tv.set("styles", "jazz,blues"); tv.set("recent", "1");
  assert.deepEqual(tuningFromForm(NA, tv), { recent: "season", styles: { only: ["jazz", "blues"] } });
  const none = new FormData(); none.set("styles_how", "out"); none.set("styles", "");
  assert.deepEqual(tuningFromForm(NA, none), {});
  const env = { DJ_TUNING: tuningWith({}, NA, { styles: { only: ["jazz", "blues"] } }) };
  assert.equal(tuningSummary(env, NA), "only Jazz and Blues");
  assert.match(tuningWords(env, NA), /STYLES: only Jazz and Blues\. A fence: .*never go outside it/);
  assert.match(tuningWords({ DJ_TUNING: tuningWith({}, NA, { styles: { out: ["hiphop"] } }) }, NA), /STYLES: no Hip-hop\. Not one song in that style/);
});

const storeWith = (rows) => { const m = new Map([["arrivals:2026", { at: NOW, rows }], ["arrivals:2025", { at: NOW, rows: [] }]]);
  return { m, get: async (k) => m.get(k), put: async (k, v) => { m.set(k, v); } }; };

test("a job for New Arrivals carries the choice, and Tune's own steer is not read as a style asked for", async () => {
  const sent = [];
  const env = { DJ_TUNING: tuningWith({}, NA, { styles: { out: ["hiphop"] } }),
    STATION: { idFromName: (n) => n, get: () => ({ fetch: async (u, init) => { const b = JSON.parse(init?.body ?? await u.text()); sent.push(b); return Response.json({ ok: true, slice: { note: "", albums: ["x"] } }); } }) } };
  await arrivalsFor(env, NA, { words: "New tuning from the listener: this month only, no Hip-hop. Follow get_dj's tuning for New Arrivals." });
  const a = sent[0].args ?? sent[0];
  assert.deepEqual(a.fence, { out: ["hiphop"] });
  assert.equal(a.words, "");
});

test("the counts: each span's albums by style, from the kept lists only, once an hour", async () => {
  const store = storeWith(LIST), never = () => { throw new Error("nothing is read for a page"); };
  const { spans } = await arrivalsOp(store, never, "arrivals-counts", {}, NOW);
  const n = (span, id) => spans[span].reduce((t, [any, , c]) => t + (any & styleBits([id]) ? c : 0), 0);
  assert.deepEqual([n("year", "hiphop"), n("year", "jazz"), n("year", "blues"), n("year", "world")], [80, 9, 4, 3]);
  assert.deepEqual([n("month", "blues"), n("month", "world")], [1, 0], "a chart's day is too loose for a month");
  store.m.set("arrivals:2026", { at: NOW, rows: [] });
  assert.deepEqual((await arrivalsOp(store, never, "arrivals-counts", {}, NOW + 60000)).spans, spans, "kept for the hour");
  assert.equal((await arrivalsOp(storeWith([]), never, "arrivals-counts", {}, NOW)).spans, null);
  assert.equal(await arrivalsCounts({}), null);
  const slow = { STATION: { idFromName: (x) => x, get: () => ({ fetch: () => new Promise(() => {}) }) } };
  assert.equal(await arrivalsCounts(slow, 20), null, "a page does not wait for them");
});

test("the pages' words for a choice", () => {
  const { stSay } = vm.runInNewContext(`${STYLES_JS}; ({ stSay: stSay })`);
  const names = STYLES.map((s) => s.name), season = styleTally(Array(10).fill("blues")), year = styleTally(Array(51).fill("blues"));
  const b = styleBits(["blues"]);
  assert.equal(stSay(names, year, "only", 0, "year", year).line, "All styles");
  assert.equal(stSay(names, year, "only", b, "year", year).line, "Only Blues · 51 new albums");
  const thin = stSay(names, season, "only", b, "season", year);
  assert.equal(thin.line, "Only Blues · 10 new albums in three months");
  assert.equal(thin.warn, "That is about an hour of music. Set How new to The year for 51.");
  assert.equal(stSay(names, null, "only", b, "year", null).line, "Only Blues", "no numbers known");
  assert.equal(stSay(names, year, "out", styleBits(["hiphop", "punk"]), "year", year).line, "Everything but Hip-hop and Punk & metal");
});

test("both Tune pages draw the choice as it is kept, and their scripts parse", async () => {
  const house = await makeHouseStore(), e = { ...makeEnv(), HOUSE: house.binding, PROGRAM_LIBRARY_KEY: KEY };
  await e.PROGRAMS.put("house:claimed", "2026-10-23T00:00:00Z");
  const f = installFetch();
  try {
    const body = new FormData(); body.set("do", "save"); body.set("styles_how", "only"); body.append("style", "jazz"); body.append("style", "blues");
    await worker.fetch(new Request(`https://x.test/buttons/${KEY}/${NA}/tune`, { method: "POST", body }), e, { waitUntil() {} });
    assert.match((await withSettings(e, null)).DJ_TUNING, /"styles":\{"only":\["jazz","blues"\]\}/);
    const get = async (p) => (await worker.fetch(new Request(`https://x.test/buttons/${KEY}/${p}`), e, { waitUntil() {} })).text();
    const phone = await get(NA);
    assert.match(phone, /Tuned: only Jazz and Blues/);
    assert.equal((phone.match(/type="checkbox" name="style"/g) ?? []).length, 13);
    assert.match(phone, /value="jazz" checked/);
    const tv = await get(`tv/tune/${NA}?room=pro-plus`);
    assert.match(tv, /data-st-row>Jazz, Blues<\/output><button type="button" class="pill" data-st-open>Choose styles ›/);
    assert.ok(tv.includes('<input type="hidden" name="styles" value="jazz,blues">') && tv.includes('data-st="jazz" aria-pressed="true"'));
    for (const html of [phone, tv]) for (const m of html.matchAll(/<script nonce="[a-f0-9]+">([\s\S]*?)<\/script>/g)) assert.doesNotThrow(() => new vm.Script(m[1]));
    assert.ok(!(await get("tv/tune/soul?room=pro-plus")).includes("tstyles\""), "nobody else's Tune has it");
  } finally { f.restore(); }
});
