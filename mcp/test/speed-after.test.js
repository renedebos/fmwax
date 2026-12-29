// NOTES NOBODY WAITS FOR (later, services.js; 2026-12-24): handed to the
// request's own waitUntil, so the answer does not wait and nothing is cut off.
import { test } from "node:test";
import assert from "node:assert/strict";

import { later } from "../services.js";

test("with a place to put it, the note is handed over; without one, the caller waits as before", async () => {
  const kept = [];
  let done = false;
  const work = new Promise((r) => setTimeout(() => { done = true; r("x"); }, 10));
  assert.equal(await later({ __after: (p) => kept.push(p) }, work), undefined);
  assert.equal(done, false, "nobody waited");
  assert.deepEqual(kept, [work], "and it is held, not dropped");
  assert.equal(await later({}, work), "x");
  assert.equal(done, true, "the cron waits for it");
});
