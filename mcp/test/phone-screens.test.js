// THE PHONE'S SCREENS (the review of 2026-12-24): what the pages must hold so
// a tap lands, a word can be read, and nothing runs off the side.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

import { barWords, renderRefusal, renderSetup, renderUse } from "../programs.js";
import worker from "../worker.js";
import { inlineSheet, installFetch, makeEnv, track } from "./harness.js";

const BASE = "/buttons/abcdefabcdef";
// The one sheet every page links.
const sheet = inlineSheet(renderUse({ base: BASE }));
const setupSheet = inlineSheet(renderSetup({ state: "open" }));

// The bars leave while a text field has the focus. They came back the moment
// it lost it, which on a phone is the middle of the tap on Ask: the click
// landed on the now bar, and Ask sent nothing.
test("the bars come back only once the tap that took the focus is over", () => {
  const html = inlineSheet(renderUse({ base: BASE }));
  assert.match(html, /\.barsout \.tabbar,\.barsout \.nowbar\{display:none\}/);
  const block = html.match(/\/\* THE TAP FIRST[\s\S]*?\*\/([\s\S]*?)\/\* END OF THE TAP FIRST \*\//)?.[1];
  assert.ok(block, "the page carries the wait");
  const on = {}, out = new Set();
  let waits = [];
  const field = { matches: (s) => s.includes("textarea") };
  vm.runInNewContext(block, {
    document: { addEventListener: (t, f) => { on[t] = f; },
      documentElement: { classList: { add: (c) => out.add(c), remove: (c) => out.delete(c) } } },
    setTimeout: (f) => { waits.push(f); return waits.length; }, clearTimeout: () => { waits = []; },
  });
  const later = () => { const w = waits; waits = []; w.forEach((f) => f()); };
  // A touch: the finger is up before the focus moves.
  on.pointerdown({}); on.pointerup({});
  on.focusout({ target: field });
  assert.ok(out.has("barsout"), "still out while the click is on its way");
  later();
  assert.ok(!out.has("barsout"), "and back after it");
  // A mouse, or a slow finger: held down past the wait.
  on.pointerdown({}); on.focusout({ target: field }); later();
  assert.ok(out.has("barsout"), "not while it is held");
  on.pointerup({}); later();
  assert.ok(!out.has("barsout"));
  // A touch the browser took over for a scroll ends too.
  on.pointerdown({}); on.focusout({ target: field }); on.pointercancel({}); later();
  assert.ok(!out.has("barsout"));
  // Leaving a button is nothing to wait for.
  on.focusout({ target: { matches: () => false } });
  assert.ok(!out.has("barsout"));
});

// A fixed near-black on the dark card measured 1.09:1: nobody could see that
// a set was an hour, or that it could be changed.
test("the Ask form's dropdowns take the page's ink", () => {
  assert.match(sheet, /\.djpage \.asksl \.devsel\{[^}]*color:var\(--ink\)/);
});

// The pill is white in both modes, so its ink is the navy in both.
test("the speaker pill's ink stays dark on its white", () => {
  assert.match(sheet, /\.djpage \.spkpill\{[^}]*background:#fff;color:#2C3E5C;/);
});

// The page carries none of the room's tokens, so navy text stood on
// near-black at 1.71:1. Its controls bring the accent's own two values.
test("a program page's buttons take the accent as text, with its dark value", () => {
  const src = readFileSync(new URL("../programs.js", import.meta.url), "utf8").match(/const PACT_CSS = `([\s\S]*?)`;/)[1];
  assert.match(src, /\.pacts,\.pdel\{--q-ink:#2C3E5C\}/);
  assert.match(src, /prefers-color-scheme:dark\)\{:root:not\(\[data-theme="light"\]\) :is\(\.pacts,\.pdel\)\{--q-ink:#AFC2E0\}\}/);
  assert.match(src, /border:1\.5px solid var\(--q-ink\);background:transparent;color:var\(--q-ink\);/);
  assert.match(src, /\.pacts \.onair\{[^}]*color:var\(--q-ink\)\}/);
});

// As wide as its longest zone, the box ran the page to 448 px on a 390 phone.
test("setup's wide dropdowns are no wider than their card", () => {
  assert.match(setupSheet, /\.use \.setform select\.setwide\{width:100%;max-width:100%;min-width:0\}/);
});

// They wore the hairline's colour: 1.2 to 1.5 against the 4.5 text needs.
test("the count beside each Shelf filter takes its filter's ink", () => {
  assert.match(sheet, /\.notes \.filter \.n\{margin-left:\.4rem;color:inherit;font-weight:400\}/);
});

// "60 minutes" lost its last letter to an 8rem cap.
test("a setup dropdown is as wide as its words, up to its card", () => {
  assert.match(setupSheet, /\.use \.setform select\{min-height:48px;width:fit-content;min-width:0;max-width:100%;/);
});

// The line said "Tap Play it now again" or "Tap Play endless again" over a
// button that read Play.
test("a start that failed says to tap the button that is there", async () => {
  const e = makeEnv();
  e.PROGRAM_LIBRARY_KEY = "abcdefabcdef";
  e.ROOM_DEVICES = JSON.stringify(["Pro Plus"]);
  e.AUTOFULFILL_ENABLED = "true";
  e.REQUEST_ROUTINE_ID = "trig_test";
  e.REQUEST_ROUTINE_TOKEN = "routine-token";
  e.ENDLESS = JSON.stringify({ mode: "live", dailyRuns: 12, presets: [
    { button: 5, dj: "hank", playlist: "SAMPLEPLAYLIST00000005" }, { button: 3, lane: true, playlist: "SAMPLEPLAYLIST00000003" }] });
  const f = installFetch({ contents: [track("a")] });
  try {
    for (const [dj, button] of [["hank", "Play"], ["soul", "Play endless"]]) for (const said of ["start-stuck", "lane-stuck", "start-asleep", "lane-asleep", "lane-start-failed"]) {
      const html = await (await worker.fetch(new Request(`https://x.test${BASE}/${dj}?endless=${said}&on=Pro+Plus`), e)).text();
      const [, label] = html.match(/<button [^>]*class="lanebtn"[^>]*>[\s\S]*?<\/span>([^<]+)<\/button>/);
      assert.equal(label, button);
      assert.match(html, new RegExp(`[Tt]ap ${button} again`), `${dj}: ${said}`);
    }
  } finally { f.restore(); }
});

// "Connected", ticked, stood over "Not connected right now". It still counts
// as done: its computer need not stay on.
test("a home helper whose computer is off is titled Set up", () => {
  const src = readFileSync(new URL("../checklist.js", import.meta.url), "utf8");
  assert.match(src, /\{ title: "Set up", state: "done", \.\.\.helperPage, detail: "Not connected right now:/);
});

// 18 to 28 px tall to a finger. The room is padding given back by a margin,
// or an unseen edge, so nothing on the page moves.
test("the speaker lists, Which DJ?'s names and its Copy are 44 px to hit", () => {
  assert.match(sheet, /\.notes \.shsub \.devsel,\.notes \.fvtop \.devsel\{[^}]*padding:\.75rem 1\.1rem \.75rem 0;margin:-\.75rem 0;/);
  assert.match(sheet, /\.djpage \.askstart \.devsel\{[^}]*position:relative;padding:\.8rem 1\.1rem \.8rem 0;margin:-\.8rem 0;/);
  const src = readFileSync(new URL("../programs.js", import.meta.url), "utf8");
  assert.match(src, /\.pacts \.pspk select\{[^}]*padding:\.75rem \.2rem;margin:-\.75rem 0;/);
  assert.match(src, /\.wcard h3 a\{[^}]*display:inline-block;position:relative;padding:\.65rem 0;margin:-\.65rem 0\}/);
  assert.match(src, /\.wcopy\{position:relative;/);
  assert.match(src, /\.wcopy::after\{content:"";position:absolute;inset:-9px\}/);
});

// At twice the size the head pushed the page sideways and the squares cut
// their words. At the usual size neither rule changes anything.
test("the page heads may wrap, and a preset's square may grow", () => {
  assert.match(sheet, /\.wallhead\.pagehead\{flex-wrap:wrap\}/);
  const src = readFileSync(new URL("../programs.js", import.meta.url), "utf8");
  assert.match(src, /\.rules \.rkey\{min-width:0;min-height:84px;/);
});

test("a refusal, a quiet speaker and the Use page say it in plain words", () => {
  assert.match(renderRefusal({ why: "No DJ by that name." }), /<h1>That didn’t work<\/h1>/);
  // The room may simply be quiet: said for one speaker as it is for the house.
  assert.equal(barWords({ state: "quiet", speaker: "Pro Plus" }).two, "Quiet, or the radio or another service — only the speaker knows");
  const kv = { day: { put: 9, delete: 0, list: 0, reads: 1, by: [["readfound", 4], ["readindex", 3], ["readjob", 1], ["readfind", 1]] }, prev: { billed: 0 } };
  assert.doesNotMatch(renderUse({ base: BASE, kv }), /<span class="ulab">read(found|index|job|find)</);
});
