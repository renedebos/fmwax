// THE PAUSED BAR ON THE TV AND THE TABLET (the owner, 2026-12-28: "when i play
// pause why does it take a moment for it to pause", "why if music is paused do
// the 'play the album, dj and tune menu options disappear from the menu on the
// bottom bar?", then: "build the faster screen and menu rows").
//
// 1. THE SCREEN BELIEVES THE HOUSE'S YES. Cloudflare's log of the owner's
//    presses that evening: the house answered a pause in 0.5 to 0.7 s, and the
//    page then waited 1.5 s before it looked, so "Paused" came about 2.5 s
//    after the tap. The route's answer to the TV's pause now carries the look
//    itself (`now`), built from the pause note and never from Spotify, and the
//    page draws it at once. A play is looked for as soon as the house says yes.
// 2. THE DJ'S SCREEN AND THE DIALS STAY IN MORE: the pause note keeps the DJ.
//    Play the album and Move stayed out that evening; since the owner's "build
//    play the album and move while paused" they stay too
//    (paused-album-move.test.js).
import { test } from "node:test";
import assert from "node:assert/strict";

import worker from "../worker.js";
import { pausedFor } from "../now.js";
import { tvBand } from "../tv.js";
import { dialsOf } from "../tuning.js";
import { makeEnv, installFetch, track, buttons } from "./harness.js";

const KEY = "abcdefabcdefabcdefabcdef";
const P = (n) => `00000000000000000000${String(n).padStart(2, "0")}`;
const SLEEVE = "https://i.scdn.co/image/ab67616d00004851plateau";
const E = { ROOM_DEVICES: JSON.stringify(["Pro Plus"]) };
const ROOM = { name: "Pro Plus", slug: "pro-plus", wiim: true };

function env() {
  const e = makeEnv();
  e.BUTTONS = buttons({ 1: P(1), 2: P(2), 3: P(3), 4: P(4), 5: P(5), 6: true, 7: P(7), 8: P(8) });
  e.PROGRAM_LIBRARY_KEY = KEY;
  e.ROOM_DEVICES = JSON.stringify(["Pro Plus", "Ultra"]);
  return e;
}
// Spotify playing a list on the Pro Plus until a pause; quiet after it. `reads` counts the looks at the player.
function player() {
  const inner = globalThis.fetch;
  const state = { playing: true, reads: 0 };
  globalThis.fetch = async (url, init) => {
    const u = new URL(String(url));
    if (u.pathname === "/v1/me/player" && (init?.method ?? "GET") === "GET") {
      state.reads += 1;
      if (!state.playing) return new Response(null, { status: 204 });
      return Response.json({ is_playing: true, progress_ms: 10, device: { id: "d1", name: "Pro Plus" },
        context: { uri: `spotify:playlist:${P(2)}` }, shuffle_state: false, repeat_state: "off",
        item: { name: "Plateau - Live", uri: "spotify:track:pl", type: "track", duration_ms: 214000, artists: [{ name: "Nirvana" }],
          album: { name: "MTV Unplugged in New York", images: [{ url: SLEEVE, width: 64 }, { url: `${SLEEVE}-640`, width: 640 }] } } });
    }
    if (u.pathname === "/v1/me/player/pause") { state.playing = false; return new Response(null, { status: 204 }); }
    if (u.pathname === "/v1/me/player/devices") return Response.json({ devices: [{ id: "d1", name: "Pro Plus" }] });
    return inner(url, init);
  };
  return { state, restore: () => { globalThis.fetch = inner; } };
}
const press = (e, fields) => worker.fetch(new Request(`https://x.test/buttons/${KEY}/wiim/transport`, { method: "POST",
  headers: { accept: "application/json", origin: "https://x.test", "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams(fields).toString() }), e);

test("1: the TV's pause is answered with the look itself, from the pause note, with no further read of Spotify", async () => {
  const e = env();
  const f = installFetch({ contents: [track("aaa")] });
  const p = player();
  try {
    const out = await (await press(e, { do: "pause", device: "Pro Plus", tv: "1" })).json();
    assert.equal(out.ok, true);
    assert.equal(p.state.reads, 1, "the one read before the pause, as before");
    const b = out.now?.band;
    assert.ok(b, "the look, in the answer");
    assert.equal(b.title, "Plateau - Live");
    assert.match(b.line3, /^Paused · /);
    assert.equal(b.tone, "held", "the round button plays it again");
    assert.deepEqual(b.ctl, { do: "again", device: "Pro Plus", label: "Play it again on the Pro Plus" });
    assert.equal(b.art, `${SLEEVE}-640`);
    assert.equal(b.move, "Pro Plus", "Move stays while paused (paused-album-move.test.js)");
    // The same band the next look gives, once Spotify has caught up.
    const look = await (await worker.fetch(new Request(`https://x.test/buttons/${KEY}/tv/now?room=pro-plus&fresh=1`), e)).json();
    assert.deepEqual(out.now.band, look.band);
    assert.equal(out.now.sig, look.sig, "and the same mark of the readings, or the page would ask for itself again");
    assert.equal(out.now.build, look.build);
  } finally { p.restore(); f.restore(); }
});

test("1: the phone's pause is answered as it was: no look in it", async () => {
  const e = env();
  const f = installFetch({ contents: [track("aaa")] });
  const p = player();
  try {
    const out = await (await press(e, { do: "pause", device: "Pro Plus" })).json();
    assert.equal(out.ok, true);
    assert.equal(out.paused.track, "Plateau - Live");
    assert.equal("now" in out, false);
  } finally { p.restore(); f.restore(); }
});

test("1: a pause that did not happen carries no look", async () => {
  const e = env();
  const f = installFetch({ contents: [track("aaa")] });
  const p = player();
  p.state.playing = false;
  try {
    const out = await (await press(e, { do: "pause", device: "Pro Plus", tv: "1" })).json();
    assert.equal(out.ok, false);
    assert.equal(out.code, "gone");
    assert.equal("now" in out, false);
  } finally { p.restore(); f.restore(); }
});

test("1: the page asks for the look with its pause, draws it at once and keeps the wait; a play is looked for at once", async () => {
  const e = env();
  const f = installFetch({ contents: [track("aaa")] });
  try {
    const html = await (await worker.fetch(new Request(`https://x.test/buttons/${KEY}/tv?room=pro-plus`), e)).text();
    assert.ok(html.includes('(what === "pause" ? "&tv=1" : "")'), "the pause asks for the look");
    assert.ok(html.includes("if (drawn) { var kept = hold; paint(out.now); hold = kept; }"), "drawn from the answer; a late 'playing' from Spotify is still not believed");
    assert.ok(html.includes("else if (!skips) ask(true);"), "a play, or a pause with no look: asked at once");
    assert.ok(html.includes("setTimeout(function () { if (skips || (hold && !drawn)) ask(true); }, 1500);"), "the look at 1.5 s only after a skip, or where the first look was not believed");
    assert.ok(html.includes("setTimeout(function () { ask(true); }, 4000);"), "and the look at 4 s, as before");
  } finally { f.restore(); }
});

test("2: the pause note's DJ goes to the bar: the DJ's screen and the dials stay in More while paused", () => {
  const base = { at: Date.now(), device: "Pro Plus", track: "T", artists: "A", pid: P(2), uri: "spotify:track:pl" };
  const paused = pausedFor(E, { ...base, dj: { key: "hank", name: "Hank" }, tune: "hank" });
  assert.deepEqual(paused.dj, { key: "hank", name: "Hank" });
  assert.equal(paused.tune, "hank");
  assert.ok(dialsOf("hank").length > 0, "Hank has dials");
  const b = tvBand({ state: "quiet", paused }, ROOM, Date.now(), { canTune: true });
  assert.deepEqual(b.more, { album: null, dj: { key: "hank", name: "Hank" } }, "the DJ's screen; a note without the song's album has no Play the album");
  assert.deepEqual(b.tune, { dj: "hank", name: "Hank" });
  assert.equal(b.move, "Pro Plus");
  // A house that keeps no dials: the DJ's screen only.
  assert.equal(tvBand({ state: "quiet", paused }, ROOM).tune, null);
  // A DJ with a screen and no dial that may be turned (a set that cannot be steered).
  const noTune = tvBand({ state: "quiet", paused: pausedFor(E, { ...base, dj: { key: "hank", name: "Hank" } }) }, ROOM, Date.now(), { canTune: true });
  assert.equal(noTune.tune, null);
  assert.ok(noTune.more.dj);
});

test("2: a note from before, or one with a DJ's key that is not a key, shows no DJ rows", () => {
  const base = { at: Date.now(), device: "Pro Plus", track: "T", artists: "A", pid: P(2) };
  const old = tvBand({ state: "quiet", paused: pausedFor(E, base) }, ROOM, Date.now(), { canTune: true });
  assert.equal(old.more, null);
  assert.equal(old.tune, null);
  for (const bad of [{ key: "../setup", name: "x" }, { key: "", name: "x" }, "hank", { name: "Hank" }]) {
    assert.equal(pausedFor(E, { ...base, dj: bad }).dj, undefined);
  }
  assert.equal(pausedFor(E, { ...base, tune: "../setup" }).tune, undefined);
  assert.equal(pausedFor(E, { ...base, dj: { key: "hank", name: "x".repeat(200) } }).dj.name.length, 80);
});
