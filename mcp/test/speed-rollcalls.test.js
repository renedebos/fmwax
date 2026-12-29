// THE ROLL CALLS ARE OPENED WHEN ASKED FOR (2026-12-24): kept as text, one
// read per DJ on first use, so a fresh start of the Worker builds none.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const parsed = [];
const parse = JSON.parse;
JSON.parse = (t, ...r) => { if (String(t).length > 10_000) parsed.push(String(t).length); return parse(t, ...r); };
const { ROLL_CALLS } = await import("../rollcalls.js");
const { rollCallSlice, rollCallsOf, hasRollCall } = await import("../rollcall.js");

test("Genre asked for what it has no list for opens none, and neither does counting the acts", () => {
  assert.equal(parsed.length, 0);
  for (const words of ["roots reggae", "smooth jazz", ""]) assert.equal(rollCallSlice("genre", { words, seed: "a" }), null, words);
  assert.equal(hasRollCall("genre", "jazz from the sixties"), true);
  const counts = { genre: rollCallsOf("genre"), hank: rollCallsOf("hank"), vibe: rollCallsOf("vibe"), constructor: rollCallsOf("constructor") };
  assert.equal(parsed.length, 0, "nothing was opened");
  assert.deepEqual(counts.vibe, []);
  assert.deepEqual(counts.constructor, []);
});

test("loading opens none; a DJ with none opens none; a job opens its own once", () => {
  assert.equal(parsed.length, 0);
  assert.equal(hasRollCall("vibe"), false);
  assert.equal(Object.keys(ROLL_CALLS).length, 5);
  assert.equal(parsed.length, 0);
  assert.ok(rollCallSlice("hank", { words: "finnish funk", seed: "a" }).fits.length);
  assert.ok(rollCallSlice("hank", { words: "deep funk", seed: "b" }).fits.length);
  assert.equal(parsed.length, 1);
  assert.equal(ROLL_CALLS.hank, ROLL_CALLS.hank);
});

const REVIEWED = new URL("../../tasks/rollcalls/", import.meta.url);
// The reviewed files stay in the house's own repo: a copy of the app has none to compare with.
test("every one of them opens, and says what the reviewed file says, quotes and accents included", { skip: !existsSync(REVIEWED) }, () => {
  for (const [key, dir] of [["dr-funkenstein", "funkenstein"], ["hank", "hank"], ["genre:jazz", "monk"], ["pub-rock", "pub-rock"], ["sessions", "sessions"]]) {
    const d = parse(readFileSync(new URL(`${dir}/final.json`, REVIEWED), "utf8"));
    const rc = ROLL_CALLS[key];
    assert.equal(rc.made, d.made, key);
    assert.deepEqual(rc.in.map((e) => [e.name, e.reason ?? null]), d.in.map((e) => [e.name, e.reason || null]), key);
    assert.ok(Array.isArray(rc.not), key);
  }
});

test("the count kept beside each list is the list's own", () => {
  for (const key of ["dr-funkenstein", "hank", "pub-rock", "sessions"]) assert.deepEqual(rollCallsOf(key), [{ acts: ROLL_CALLS[key].in.length }], key);
  assert.deepEqual(rollCallsOf("genre"), [{ genre: "jazz", acts: ROLL_CALLS["genre:jazz"].in.length }]);
});
