// THE BIG SLEEVE (the owner, 2026-10-13, design A of docs/design/now-sleeve):
// the now panel draws Spotify's sleeve across its top, the song in two lines
// under it, and a progress line. The bar's answer carries the 640 picture,
// the album's name and where the song was at the read; the panel counts on
// from there. No extra Spotify call: all of it is in the one player read.
import { test } from "node:test";
import assert from "node:assert/strict";

import realWorker from "../worker.js";
import { roomPlaying, sleeveOf } from "../now.js";
import { makeEnv, installFetch, buttons, withSheet } from "./harness.js";
const worker = withSheet(realWorker);

const IMGS = [640, 300, 64].map((w) => ({ url: `https://i.scdn.co/image/s${w}`, width: w, height: w }));
const st = (extra = {}) => ({
  is_playing: true, progress_ms: 172_000, device: { name: "Pro Plus", id: "d" }, context: null,
  item: { name: "Put It On The Line", uri: "spotify:track:x", duration_ms: 217_000, artists: [{ name: "Lyn Collins" }],
    album: { name: "Check Me Out If You Don't Know Me By Now", images: IMGS } },
  ...extra,
});

test("the bar's answer carries the 640 sleeve, the album and where the song was at the read", () => {
  const p = roomPlaying(st({ readAt: 1_000 }));
  assert.equal(p.art, "https://i.scdn.co/image/s64", "the small row's picture is unchanged");
  assert.equal(p.sleeve, "https://i.scdn.co/image/s640", "the big one is the 640");
  assert.equal(p.album, "Check Me Out If You Don't Know Me By Now");
  assert.deepEqual(p.pos, { ms: 172_000, of: 217_000, at: 1_000 });
  // A read with no time on it (a kept answer from before this) has no line.
  assert.ok(!("pos" in roomPlaying(st())), "no read time, no position");
  // A record with only small pictures gives its largest.
  assert.equal(sleeveOf({ album: { images: IMGS.slice(1) } }, 600), "https://i.scdn.co/image/s300");
});

test("the panel has the big sleeve's parts, and the script draws them only while Spotify plays here", async () => {
  const e = makeEnv();
  e.BUTTONS = buttons({ 1: "0000000000000000000001" });
  e.PROGRAM_LIBRARY_KEY = "abcdefabcdefabcdefabcdef";
  const f = installFetch();
  try {
    const html = await (await worker.fetch(new Request("https://x.test/buttons/abcdefabcdefabcdefabcdef/wiim"), e)).text();
    assert.match(html, /<p class="nbs1" id="nbs1"><\/p><p class="nbal" hidden><\/p><p class="nbby" hidden><\/p><p class="nbfsay" role="status" hidden><\/p><p class="nbbyset" hidden><\/p><p class="nbs2"><\/p>/, "the artist and album line, then whose set it is, under the song");
    assert.match(html, /<div class="nbprog" hidden><div class="nbpbar" aria-hidden="true"><i><\/i><\/div><p class="nbptime">/, "the progress line");
    assert.ok(html.includes('var big = w.tone === "live" && o.sleeve ? String(o.sleeve) : ""'), "big only while Spotify plays here");
    assert.ok(html.includes('classList.toggle("big", !!big)'));
    assert.match(html, /\.nbpanel\.big\{max-height:calc\(100% - 40px - env\(safe-area-inset-top\)\)\}/, "the panel may take the screen but 40 px");
  } finally { f.restore(); }
});

async function barPage() {
  const e = makeEnv();
  e.BUTTONS = buttons({ 1: "0000000000000000000001" });
  e.PROGRAM_LIBRARY_KEY = "abcdefabcdefabcdefabcdef";
  const f = installFetch();
  try { return await (await worker.fetch(new Request("https://x.test/buttons/abcdefabcdefabcdefabcdef/wiim"), e)).text(); } finally { f.restore(); }
}

// THE DISC COMES BACK (2026-12-24): after a press that worked, the one look
// that followed could fail, and the disc stayed off for good.
test("the look after a press fails: the disc is given back, one more look is made, and then it is said", async () => {
  const html = await barPage();
  const src = html.match(/function recheck\(ms[^)]*\) \{[\s\S]*?\n  \}\n/)[0];
  const run = async (args, answers) => {
    const disc = { disabled: true }, two = { textContent: "Starting it again…" }, waits = [], drawn = [];
    const bar = { getAttribute: () => "/now" };
    const recheck = new Function("bar", "disc", "two", "redraw", "setTimeout", "fetch", `${src}; return recheck;`)(bar, disc, two, (o) => drawn.push(o),
      (fn, ms) => waits.push([fn, ms]), async () => { const a = answers.shift(); if (a instanceof Error) throw a; return a; });
    recheck(...args);
    const seen = [];
    while (waits.length) { const [fn, ms] = waits.shift(); fn(); await new Promise((r) => setImmediate(r)); seen.push([ms, disc.disabled]); }
    return { seen, drawn, said: two.textContent };
  };
  const bad = { ok: false }, good = { ok: true, json: async () => ({ state: "playing" }) };
  assert.deepEqual((await run([300, true], [new Error("offline"), good])), { seen: [[300, false], [3000, false]], drawn: [{ state: "playing" }], said: "Starting it again…" });
  const twice = await run([300, true], [bad, bad]);
  assert.equal(twice.seen.length, 2, "not a third time"); assert.match(twice.said, /^Sent, but what is playing could not be read/);
  assert.deepEqual((await run([900], [bad])).seen, [[900, true]], "another control's look leaves the disc alone");
  assert.match(html, /verb === "hpause" \? "The pause" : "That"\) \+ " did not reach the house/, "a play that failed is not called a pause");
});

// SEEN WHEN IT IS SEEN (2026-12-24): "Articles are in" was marked as read at
// the tap, so on a weak connection the notice was gone and nothing opened.
test("opening Articles are in: the notice stays when the view does not load, and goes when it does", async () => {
  const html = await barPage();
  const src = ["newsOpen", "aboutOpen"].map((n) => html.match(new RegExp(`function ${n}\\([^)]*\\) \\{(?:[^\\n]*\\}\\n|[\\s\\S]*?\\n  \\}\\n)`))[0]).join("\n");
  const tap = async (answer) => {
    const kept = {}, el = () => ({ classList: { add() {}, remove() {} }, appendChild() {}, addEventListener() {}, focus() {}, querySelector: (q) => (q === "[data-ab-back]" ? el() : null) });
    let drawn = 0, said = "";
    const open = new Function("sheet", "bar", "note", "newsDraw", "last", "localStorage", "document", "fetch", `var aboutShut = null;\n${src}; return newsOpen;`)(
      { querySelector: () => el() }, { getAttribute: () => "/b" }, (t) => { said = t; }, () => { drawn++; }, null,
      { setItem: (k, v) => { kept[k] = v; } }, { createElement: el }, async () => answer);
    open({ currentTarget: { getAttribute: (k) => (k === "data-at" ? "T1" : ""), hasAttribute: () => false } });
    await new Promise((r) => setImmediate(r));
    return { kept, drawn, said };
  };
  const lost = await tap({ ok: false });
  assert.deepEqual(lost.kept, {}); assert.match(lost.said, /did not load/);
  const seen = await tap({ ok: true, text: async () => "<p>view</p>" });
  assert.deepEqual(seen.kept, { "house:news": "T1" }); assert.equal(seen.drawn, 1);
});
