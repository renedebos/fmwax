// HANG UP FINISHES WHAT IS ON ITS WAY (2026-11-05). The owner asked Talk for a
// Pub Rock set, heard "Pub Rock's on it, starting on the Ultra" and hung up 30
// seconds in; the house never got the ask. On the next try the backend first
// asked get_dj for "DJ Pup Rock" (refused), then filed ask_dj at 31 seconds.
// The page now holds a hang-up while the backend or a tool is working, until
// the work is in (thirty seconds at most), and says the ask's own line.
//
// These run the Talk page's own script, in a small fake of the browser: the
// line, the data channel, the doors, and a clock the test moves.
import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";

import { renderTalk } from "../programs.js";

const SAID = "Pub Rock's on it: an hour, starting on the Ultra in about five minutes, unless something else is started before then. " +
  "It goes on preset 1, in place of the set there. You can hang up.";

// `store`: the screen's session storage, as a plain object. `history`: the
// browser's ({ length, back() }). `hist`: the TV's conversation column.
function page({ window: win = { addEventListener() {} }, data = {}, standby = false, store = null, history = null, hist = false } = {}) {
  if (store) win.sessionStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  if (history) win.history = history;
  const node = (tag) => ({ tag, className: "", textContent: "", children: [],
    appendChild(c) { this.children.push(c); }, removeChild(c) { this.children = this.children.filter((x) => x !== c); },
    get firstChild() { return this.children[0]; }, querySelector(q) { return this.children.find((c) => c.tag === q) ?? null; } });
  const html = renderTalk({ base: "/buttons/k", devices: ["Pro Plus", "Ultra"], defaultDevice: "Ultra",
    asks: [{ btn: 1, label: "Spotify" }] });
  const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1])
    .find((s) => s.includes('document.querySelector("main.talk")'));
  assert.ok(script, "the Talk script");

  // The clock and the timers, moved by the test.
  const clock = { t: 1_000_000 };
  let timers = [], tid = 0;
  const at = (fn, ms, every) => { const id = ++tid; timers.push({ id, due: clock.t + (Number(ms) || 0), fn, every }); return id; };
  const cancel = (id) => { timers = timers.filter((x) => x.id !== id); };
  async function advance(ms) {
    const end = clock.t + ms;
    for (;;) {
      const next = timers.filter((x) => x.due <= end).sort((a, b) => a.due - b.due)[0];
      if (!next) break;
      clock.t = next.due;
      if (next.every) next.due += next.every; else cancel(next.id);
      next.fn();
      await settle();
    }
    clock.t = end;
  }

  // The elements the script reads by id, and the main block's settings.
  const els = {};
  const el = (id) => els[id] ?? (els[id] = {
    id, textContent: id === "hangup" ? "Hang up" : "", hidden: id === "hangup", innerHTML: "", value: "Ultra", listeners: {},
    classList: { add() {}, remove() {} }, setAttribute() {}, removeAttribute() {}, hasAttribute: () => false,
    getAttribute: () => null, closest: () => null, setPointerCapture() {},
    addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); },
  });
  if (hist) els.thistory = node("div");
  const attrs = { "data-base": "/buttons/k", "data-idle": "30000", "data-beat": "30000", "data-rate": "5", ...data };
  const main = { getAttribute: (k) => attrs[k] ?? null, setAttribute: (k, v) => { attrs[k] = v; } };
  const docListeners = {};
  const document = {
    hidden: false, cookie: "",
    querySelector: (q) => (q === "main.talk" ? main : null),
    getElementById: el,
    addEventListener: (type, fn) => { (docListeners[type] ??= []).push(fn); },
    dispatchEvent() {},
    ...(hist ? { createElement: node } : {}),
  };

  // The line: one peer connection and its data channel; what the page sends on it is kept.
  const sent = [], senders = [];
  const dc = { readyState: "open", send: (s) => sent.push(JSON.parse(s)), onmessage: null, onclose: null, onerror: null };
  class RTCPeerConnection {
    constructor() { this.iceGatheringState = "complete"; this.localDescription = { sdp: "offer" }; }
    addTrack(t) { const sender = { track: t, replaceTrack(n) { this.track = n; } }; senders.push(sender); return sender; } createDataChannel() { return dc; } async createOffer() { return { sdp: "offer" }; }
    async setLocalDescription() {} async setRemoteDescription() {} addEventListener() {} close() {}
  }
  const track = { enabled: false, stop() {} };
  const stream = { getAudioTracks: () => [track], getTracks: () => [track] };

  // The doors. A tool call waits until the test answers it.
  const calls = [], tools = [];
  async function fetch(url, init = {}) {
    const path = String(url).replace("/buttons/k", "");
    calls.push({ path, body: init.body });
    const reply = (status, body) => ({ ok: status < 400, status, json: async () => body });
    if (path === "/talk/session") {
      calls[calls.length - 1].headers = init.headers;
      return reply(201, { cap: "cap1", sdp: "answer", used: 0, cap_minutes: 60, ...(standby ? { standby: true } : {}) });
    }
    if (path === "/talk/tool") {
      return new Promise((resolve) => tools.push({ name: JSON.parse(init.body).name, answer: (body) => resolve(reply(200, body)) }));
    }
    return reply(200, { ok: true, used: 1, cap_minutes: 60, remaining: 59 });
  }

  vm.runInNewContext(script, {
    document, window: win, navigator: { mediaDevices: { getUserMedia: async () => stream }, sendBeacon: () => true },
    RTCPeerConnection, fetch, CustomEvent: class { constructor(t) { this.type = t; } }, Blob: class {},
    setTimeout: at, clearTimeout: cancel, setInterval: (fn, ms) => at(fn, ms, ms), clearInterval: cancel,
    Date: { now: () => clock.t }, console,
    ...(win.AudioContext ? { AudioContext: win.AudioContext } : {}),
  });
  const settle = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); };
  const event = async (ev) => { dc.onmessage({ data: JSON.stringify(ev) }); await settle(); };
  const backend = (type, extra = {}) => event({ type: "response.event", delegation_id: "d1", event: { type, ...extra } });
  const callFor = (name) => backend("response.output_item.done",
    { item: { type: "function_call", name, call_id: `c_${name}`, arguments: "{}" } });
  const fire = async (id, type) => { for (const fn of el(id).listeners[type] ?? []) fn({ preventDefault() {}, pointerId: null }); await settle(); };

  return {
    clock, advance, sent, senders, calls, tools, el, event, backend, callFor, settle, phase: () => attrs["data-phase"], attrs, track,
    async start() {
      await fire("hold", "pointerdown");
      await fire("hold", "pointerup");
      await event({ type: "session.started" });
    },
    hangUp: () => fire("hangup", "click"),
    async seen(shown) { document.hidden = !shown; for (const fn of docListeners.visibilitychange ?? []) fn(); await settle(); },
    talk: () => fire("hold", "pointerdown"),
    closed: () => calls.some((c) => c.path === "/talk/closed") || sent.some((m) => m.type === "session.close"),
    async key() { for (const fn of docListeners.keydown ?? []) fn({ key: "ArrowDown" }); await settle(); },
    turns: () => (els.thistory?.children ?? []).map((d) => `${d.className}: ${d.querySelector("p").textContent}`),
    state: () => el("tstate").textContent,
  };
}

test("a hang-up while the ask is on its way waits for it, through a refused name and the ask after it, then hangs up with its line", async () => {
  const p = page();
  await p.start();
  // The backend looks the misheard name up first, and the person hangs up while it does.
  await p.backend("response.created");
  await p.callFor("get_dj");
  await p.backend("response.completed");
  await p.hangUp();
  assert.equal(p.closed(), false, "not closed: the backend is still working");
  assert.equal(p.state(), "Finishing what you asked, then hanging up…");
  assert.equal(p.el("hangup").textContent, "Hang up now");
  // get_dj answers with its refusal: the outputs go back, the backend goes on, the line stays.
  p.tools.shift().answer({ error: 'no DJ called "DJ Pup Rock".' });
  await p.settle();
  assert.equal(p.closed(), false, "the continuation is coming");
  assert.ok(p.sent.some((m) => m.type === "response.create"));
  // The second step: the ask itself.
  await p.backend("response.created");
  await p.callFor("ask_dj");
  await p.backend("response.completed");
  assert.equal(p.closed(), false, "the ask is in flight");
  p.tools.shift().answer({ output: JSON.stringify({ status: "sent", dj: "Pub Rock", preset: 1, said: SAID }) });
  await p.settle();
  assert.equal(p.closed(), false, "the backend says it next");
  await p.backend("response.created");
  await p.backend("response.completed");
  // Now nothing is in flight: the line closes, and the ask went in before it did.
  assert.equal(p.closed(), true);
  const toolAt = p.calls.findLastIndex((c) => c.path === "/talk/tool");
  assert.ok(toolAt < p.calls.findIndex((c) => c.path === "/talk/closed"), "the ask before the hang-up");
  await p.advance(2600);
  assert.equal(p.state(), "Pub Rock's on it: an hour, starting on the Ultra in about five minutes, unless something else is " +
    "started before then. It goes on preset 1, in place of the set there. Hung up.");
  assert.equal(p.el("hangup").textContent, "Hang up", "the button's own name again");
});

test("with nothing in flight Hang up hangs up at once, and a second press during the wait does too", async () => {
  const quiet = page();
  await quiet.start();
  await quiet.hangUp();
  assert.equal(quiet.closed(), true, "nothing to wait for");
  await quiet.advance(2600);
  assert.equal(quiet.state(), "Hung up.");

  const twice = page();
  await twice.start();
  await twice.backend("response.created");
  await twice.hangUp();
  assert.equal(twice.closed(), false);
  await twice.hangUp();
  assert.equal(twice.closed(), true, "Hang up now means now");
});

test("the wait is thirty seconds at most, and holding the button to talk again ends it", async () => {
  const p = page();
  await p.start();
  await p.backend("response.created");
  await p.callFor("ask_dj");
  await p.hangUp();
  await p.advance(29_000);
  assert.equal(p.closed(), false);
  await p.advance(2_000);
  assert.equal(p.closed(), true, "a tool that never answers does not hold the line open");

  const back = page();
  await back.start();
  await back.backend("response.created");
  await back.hangUp();
  await back.talk();
  assert.equal(back.el("hangup").textContent, "Hang up", "talking again is not hanging up");
  await back.backend("response.completed");
  assert.equal(back.closed(), false, "the wait is over: nothing hangs up when the work ends");
});

// TALK ON THE TV (2026-11-19): in the fmwax TV app the page tells the app a
// line opened and closed, so the room's receiver plays the TV's sound only
// while Talk is on. In a browser there is no fmwaxTV, and nothing happens.
test("in the TV app the page tells the app when a line opens and when it closes", async () => {
  const said = [];
  const p = page({ window: { addEventListener() {}, fmwaxTV: { sound: () => true, talk: (on) => said.push(on) } } });
  await p.start();
  assert.deepEqual(said.filter((x) => x === true), [true], "on once the line is live");
  await p.hangUp();
  await p.advance(2600);
  assert.equal(said.at(-1), false, "off when it closes");
  const html = renderTalk({ base: "/buttons/k", devices: ["Pro Plus"], defaultDevice: "Pro Plus" });
  assert.match(html, /<p class="vsum tvsound" hidden>On this TV the music goes quiet while you talk, and comes back when you hang up\.<\/p>/);
  const plain = page();
  await plain.start();
  await plain.hangUp();
  assert.equal(plain.closed(), true, "a browser without the app: Talk as before");
});

// OFF THE SCREEN AND BACK (Codex, 2026-11-19, before the app's download):
// the app tells the page it is hidden and puts the receiver back; a line
// still open when the page is shown again asks for TV again, a closed one not.
test("in the TV app a line still open when the page is shown again asks for TV again; a line that closed does not", async () => {
  const said = [];
  const p = page({ window: { addEventListener() {}, fmwaxTV: { sound: () => true, talk: (on) => said.push(on) } } });
  await p.start();
  assert.deepEqual(said, [true]);
  // The desk is busy, so hidden does not close at once.
  await p.backend("response.created");
  await p.seen(false);
  assert.equal(p.closed(), false, "busy: not closed yet");
  await p.seen(true);
  assert.deepEqual(said, [true, true], "shown again with the line open: TV again");
  await p.backend("response.completed");
  await p.seen(false);
  await p.advance(2600);
  assert.equal(p.closed(), true, "hidden and not busy: closed");
  assert.equal(said.at(-1), false);
  const n = said.length;
  await p.seen(true);
  assert.equal(said.length, n, "shown again after it closed: nothing asked");
});

// GUIDE HELD TO TALK (MC-48): the TV app hands the remote's Guide key to
// window.fmwaxGuide, down and up; it is the hold's own press and release.
test("Guide held in the TV app is the hold: down opens the line, up lets go", async () => {
  const keys = [];
  const win = { addEventListener() {}, fmwaxTV: { sound: () => true, talk() {}, talkKeys: (on) => keys.push(on) } };
  const p = page({ window: win });
  assert.deepEqual(keys, [true], "the page says it takes Guide");
  win.fmwaxGuide(true);
  await p.settle();
  assert.ok(p.calls.some((c) => c.path === "/talk/session"), "the first press opens the line");
  win.fmwaxGuide(false);
  await p.settle();
  await p.event({ type: "session.started" });
  win.fmwaxGuide(true);
  await p.settle();
  assert.ok(p.sent.some((m) => m.type === "session.input_audio.unmute"), "a press on an open line unmutes");
  win.fmwaxGuide(false);
  await p.settle();
  assert.ok(p.sent.some((m) => m.type === "session.input_audio.mute"), "the release mutes");
});

// THE TV OPENS THE LINE WITH THE SCREEN, AND THE BUTTON SAYS THE PHASE (MC-48,
// measured 2026-11-19: press to listening 2.1 s on a new line, 0.05 s on an
// open one).
test("on the TV the line opens with the screen, muted, and the phase goes opening, ready, listening, thinking", async () => {
  const p = page({ data: { "data-preopen": "1" } });
  await p.settle();
  assert.ok(p.calls.some((c) => c.path === "/talk/session"), "opened with no press");
  assert.equal(p.phase(), "opening");
  await p.event({ type: "session.started" });
  assert.ok(p.sent.some((m) => m.type === "session.input_audio.mute"), "muted: nobody is holding");
  assert.equal(p.phase(), "ready");
  await p.talk();
  assert.equal(p.phase(), "opening", "asked to unmute: not yet");
  await p.event({ type: "session.input_audio.unmuted" });
  assert.equal(p.phase(), "listening");
  const phone = page();
  await phone.settle();
  assert.ok(!phone.calls.some((c) => c.path === "/talk/session"), "the phone opens on the first press, as before");
});

// MUSIC STARTED IN THIS ROOM HANGS UP AFTER THE ANSWER (the owner,
// 2026-11-19): on the TV the receiver was on Talk's sound until 30 seconds
// after the desk's last word, so music asked for "right away" was heard late.
async function musicCall(startedOn, { tv = true, room = "Pro Plus" } = {}) {
  const p = page({ window: { addEventListener() {}, ...(tv ? { fmwaxTV: { sound: () => true, talk() {} } } : {}) },
    data: room ? { "data-room": room } : {} });
  await p.start();
  await p.backend("response.created");
  await p.callFor("play_endless");
  await p.backend("response.completed");
  p.tools[0].answer({ output: JSON.stringify({ status: "own-preset" }), ...(startedOn ? { started: startedOn } : {}) });
  await p.settle();
  // The backend says it: the continuation's own response.
  await p.backend("response.created");
  await p.backend("response.completed");
  await p.event({ type: "session.output_transcript.delta", delta: "Hank's on." });
  await p.event({ type: "session.output_transcript.done" });
  return p;
}
test("on the TV, music started in the TV's own room: the line hangs up a moment after the desk's answer", async () => {
  const p = await musicCall("Pro Plus");
  await p.advance(1000);
  assert.equal(p.closed(), false, "the desk's last words play out first");
  await p.advance(2000);
  assert.equal(p.closed(), true, "then it hangs up, and the receiver goes back to the music");
});
test("music started in another room, on the phone, or nothing started: the line stays for its usual quiet time", async () => {
  for (const [why, p] of [["another room", await musicCall("Ultra")], ["the phone", await musicCall("Pro Plus", { tv: false })],
    ["no room on the page", await musicCall("Pro Plus", { room: null })], ["nothing started", await musicCall(null)]]) {
    await p.advance(5000);
    assert.equal(p.closed(), false, why);
    await p.advance(30000);
    assert.equal(p.closed(), true, `${why}: after the quiet time, as before`);
  }
});

// HANDS-FREE TALK, THE TRIAL (the owner, 2026-12-02: the Talk screen opens the
// line and waits for a voice, nothing held; about thirty quiet seconds hang
// up; the circle says waiting, listening, speaking).
const HF = { "data-preopen": "1", "data-handsfree": "1", "data-rate2": "2" };
test("hands-free: the line opens waiting with the microphone open and no mute, wakes to listening, goes back to waiting, and counts two rates", async () => {
  const p = page({ data: HF, standby: true });
  await p.settle();
  const asked = p.calls.find((c) => c.path === "/talk/session");
  assert.equal(asked.headers["x-talk-standby"], "1", "the page asks the house for a line that waits");
  await p.event({ type: "session.started" });
  assert.equal(p.attrs["data-hf"], "1");
  assert.equal(p.track.enabled, true, "the microphone is open with nothing held");
  assert.ok(!p.sent.some((m) => m.type === "session.input_audio.mute"), "never muted");
  assert.equal(p.phase(), "waiting");
  assert.equal(p.state(), "Waiting. Say something.");
  // A press holds nothing and unmutes nothing.
  await p.talk();
  assert.ok(!p.sent.some((m) => m.type === "session.input_audio.unmute"));
  // Ten seconds in, a voice wakes it.
  await p.advance(10_000);
  await p.event({ type: "session.resumed" });
  assert.equal(p.phase(), "listening");
  await p.event({ type: "session.input_transcript.delta", delta: "play some soul" });
  await p.event({ type: "session.output_transcript.delta", delta: "Sure." });
  assert.equal(p.phase(), "speaking");
  await p.advance(4_000);
  assert.equal(p.phase(), "listening", "the caption leaves speaking once the desk has been quiet a moment");
  // The idle timeout puts it back to waiting; the meter says both rates.
  await p.advance(6_000);
  await p.event({ type: "session.paused" });
  assert.equal(p.phase(), "waiting");
  await p.advance(5_000);
  assert.equal(p.el("meter").textContent, "This line: 0:25 · $0.01 (0:15 waiting)", "10 s awake at 5 cents, 15 s waiting at 2");
  assert.equal(p.closed(), false);
});

test("hands-free: thirty quiet seconds after the last word hang up, with a countdown over the last ten; a word or a press keeps the line", async () => {
  const p = page({ data: HF, standby: true });
  await p.settle();
  await p.event({ type: "session.started" });
  await p.event({ type: "session.resumed" });
  await p.event({ type: "session.output_transcript.delta", delta: "Done." });
  await p.advance(19_000);
  assert.equal(p.closed(), false);
  assert.ok(!p.attrs["data-leaving"]);
  await p.advance(3_000);
  assert.equal(p.attrs["data-leaving"], "1");
  assert.match(p.state(), /^Hanging up in \d+… say something to stay\.$/);
  assert.equal(p.phase(), "waiting");
  // A word keeps it.
  await p.event({ type: "session.input_transcript.delta", delta: "wait" });
  await p.advance(1_500);
  assert.ok(!p.attrs["data-leaving"] || p.attrs["data-leaving"] !== "1" || !/^Hanging/.test(p.state()), "the countdown is gone");
  await p.advance(20_000);
  assert.equal(p.closed(), false, "thirty seconds from the last word, not from the first");
  // A press keeps it too.
  await p.talk();
  await p.advance(25_000);
  assert.equal(p.closed(), false);
  await p.advance(8_000);
  assert.equal(p.closed(), true, "then it hangs up");
});

test("hands-free: work in flight is never hung up on, and a house that answers without standby is hold-to-talk as before", async () => {
  const p = page({ data: HF, standby: true });
  await p.settle();
  await p.event({ type: "session.started" });
  await p.event({ type: "session.resumed" });
  await p.backend("response.created");
  await p.callFor("ask_dj");
  await p.event({ type: "session.paused" });
  await p.advance(60_000);
  assert.equal(p.closed(), false, "a set being made holds the line, paused or not");
  const old = page({ data: HF, standby: false });
  await old.settle();
  await old.event({ type: "session.started" });
  assert.equal(old.attrs["data-hf"], "0");
  assert.ok(old.sent.some((m) => m.type === "session.input_audio.mute"), "muted: hold to talk");
  assert.equal(old.track.enabled, false);
  await old.talk();
  assert.ok(old.sent.some((m) => m.type === "session.input_audio.unmute"), "a press unmutes, as before");
});

// CODEX'S REVIEW OF THE TRIAL (2026-12-02): a wake is someone starting to
// speak; a screen hidden while the line opens never gets an open microphone;
// a hold begun before the house said "hold-to-talk after all" counts; and the
// screen says the microphone is open in every phase.
test("hands-free: a wake holds the quiet clock (three in a row with no word do not), and the open microphone is on the screen", async () => {
  const p = page({ data: HF, standby: true });
  await p.settle();
  await p.event({ type: "session.started" });
  assert.equal(p.attrs["data-mic"], "1");
  await p.advance(28_000);
  await p.event({ type: "session.resumed" });
  await p.advance(10_000);
  assert.equal(p.closed(), false, "woken at 28 s: not hung up at 30");
  // Noise: wakes with no words stop counting after the third.
  for (let i = 0; i < 5 && !p.closed(); i++) {
    await p.event({ type: "session.paused" }); await p.advance(15_000);
    if (!p.closed()) await p.event({ type: "session.resumed" });
  }
  await p.advance(3_000);
  assert.equal(p.closed(), true, "noise alone does not keep the line");
  assert.equal(p.attrs["data-mic"], "0", "and the microphone is closed, and says so");
});

test("hands-free: a screen hidden while the line opens closes it with the microphone never opened; a hold begun before a fallback counts", async () => {
  const p = page({ data: HF, standby: true });
  await p.settle();
  await p.seen(false);
  await p.event({ type: "session.started" });
  assert.equal(p.track.enabled, false, "never an unseen open microphone");
  assert.equal(p.closed(), true);
  const old = page({ data: HF, standby: false });
  await old.settle();
  await old.talk();
  await old.event({ type: "session.started" });
  assert.ok(old.sent.some((m) => m.type === "session.input_audio.unmute"), "the hold in progress unmutes");
  assert.ok(!old.sent.some((m) => m.type === "session.input_audio.mute"));
  assert.equal(old.track.enabled, true);
});

// AFTER THE FIRST COUCH TRY (the owner, 2026-12-02): the wait for the music
// felt long, and telling Talk to go back to the music did nothing. A
// hands-free line hangs up after fifteen quiet seconds, and a goodbye that is
// the whole sentence hangs up at once; the trial's timings go with "done".
test("hands-free: fifteen quiet seconds hang up, a spoken goodbye hangs up at once, and a request that only starts like one does not", async () => {
  const data = { ...HF, "data-idle2": "15000" };
  let p = page({ data, standby: true });
  await p.settle();
  await p.event({ type: "session.started" });
  await p.advance(14_000);
  assert.equal(p.closed(), false);
  await p.advance(2_000);
  assert.equal(p.closed(), true, "fifteen, not thirty");
  await p.advance(3_000);
  assert.equal(p.state(), "Hung up after 15 quiet seconds.");

  p = page({ data, standby: true });
  await p.settle();
  await p.event({ type: "session.started" });
  await p.event({ type: "session.resumed" });
  await p.event({ type: "session.input_transcript.delta", delta: "Okay, back to" });
  await p.event({ type: "session.input_transcript.delta", delta: " the music." });
  await p.advance(1_000);
  assert.equal(p.closed(), true, "hung up a second after the goodbye");
  const done = p.calls.find((c) => c.path === "/talk/closed");
  assert.ok(JSON.parse(done.body).hf.some((l) => l.startsWith("a sentence of 5 words, goodbye: yes +")), "the timings go to the house with done: a count, never the words");
  assert.ok(JSON.parse(done.body).hf.some((l) => l.startsWith("microphone: peak 0.0000, mean 0.0000 over 0 looks (not measured)")), "and what the microphone gave, in numbers");
  assert.ok(JSON.parse(done.body).hf.some((l) => /^microphone: .* sent as it is \+/.test(l)), "a page that asks for no gain sends the microphone as it is");
  await p.advance(3_000);
  assert.equal(p.state(), "Back to the music.");

  p = page({ data, standby: true });
  await p.settle();
  await p.event({ type: "session.started" });
  await p.event({ type: "session.resumed" });
  await p.event({ type: "session.input_transcript.delta", delta: "Back to the music of the seventies" });
  await p.advance(2_000);
  assert.equal(p.closed(), false, "a request, not a goodbye");
  // A goodbye while a set is being filed waits for it.
  p = page({ data, standby: true });
  await p.settle();
  await p.event({ type: "session.started" });
  await p.backend("response.created");
  await p.callFor("ask_dj");
  await p.event({ type: "session.input_transcript.delta", delta: "that's all, thanks" });
  await p.advance(1_000);
  assert.equal(p.closed(), false);
  assert.equal(p.state(), "Finishing what you asked, then hanging up…");
});

// THE COUCH, THE SAME NIGHT: three goodbyes were not taken, because the desk
// answered within a second and its first word cleared the line the page read.
test("a goodbye is taken though the desk has already begun to answer, in the ways people say it; words also wake the screen", async () => {
  const data = { ...HF, "data-idle2": "15000" };
  for (const said of ["Go back to the music.", "Can you return to the music, please?", "Okay, that's it. Thanks.", "Let's go back to music", "Music, please."]) {
    const p = page({ data, standby: true });
    await p.settle();
    await p.event({ type: "session.started" });
    assert.equal(p.phase(), "waiting");
    await p.event({ type: "session.input_transcript.delta", delta: said });
    assert.equal(p.phase(), "listening", "no session.resumed came on the couch: words say the line is awake");
    await p.advance(300);
    await p.event({ type: "session.output_transcript.delta", delta: "Sure" });
    await p.advance(400);
    assert.equal(p.closed(), true, said);
  }
  for (const said of ["Play some music", "Stop the music", "Back to the music of the seventies", "What music is this?"]) {
    const p = page({ data, standby: true });
    await p.settle();
    await p.event({ type: "session.started" });
    await p.event({ type: "session.input_transcript.delta", delta: said });
    await p.advance(1_500);
    assert.equal(p.closed(), false, said);
  }
});

// "IT'S BEEN FUZZY" (the couch, 2026-12-02 ~21:52): the microphone heard the
// desk from the room's speakers and the desk answered itself. The echo guard
// is on unless switched off, and a press cuts in on the desk.
test("hands-free: the echo guard is on unless switched off, and a press while the desk speaks cuts in", async () => {
  const p = page({ data: { ...HF, "data-idle2": "15000" }, standby: true });
  await p.settle();
  assert.equal(p.attrs["data-guard"], "1");
  assert.equal(p.el("hfguard").textContent, "Echo guard: on");
  await p.event({ type: "session.started" });
  await p.event({ type: "session.output_transcript.delta", delta: "It was a 1932 ballad" });
  await p.talk();
  await p.event({ type: "session.input_transcript.delta", delta: "that's all" });
  await p.advance(700);
  const lines = JSON.parse(p.calls.find((c) => c.path === "/talk/closed").body).hf;
  assert.ok(lines[0].startsWith("started, waiting, guard on +"));
  assert.ok(lines.some((l) => l.startsWith("cut in by the button +")));
});

// STRAIGHT BACK TO THE MUSIC (the owner, 2026-12-02: "when we say skip the
// song and the desk says it skips ... and then still there is silence ...
// should it maybe just immediately go to the music"). Hands-free hangs up as
// soon as the desk has said its word after Talk acted on the room's music.
test("hands-free: after a skip in the TV's room the line goes back to the music once the desk has answered; a question keeps the line", async () => {
  const win = () => ({ addEventListener() {}, fmwaxTV: { sound: () => true, talk() {}, talkKeys() {} } });
  const data = { ...HF, "data-idle2": "15000", "data-room": "Pro Plus" };
  const run = async (tool, answer) => {
    const p = page({ window: win(), data, standby: true });
    await p.settle();
    await p.event({ type: "session.started" });
    await p.event({ type: "session.input_transcript.delta", delta: "skip this song" });
    await p.backend("response.created");
    await p.callFor(tool);
    await p.backend("response.completed");
    p.tools.shift().answer(answer);
    await p.settle();
    await p.backend("response.created");
    await p.backend("response.completed");
    return p;
  };
  // Music started in the room: the desk says what it put on first.
  let p = await run("play_playlist", { output: "{}", started: "Pro Plus" });
  await p.advance(3_000);
  assert.equal(p.closed(), false, "the desk has not said so yet");
  await p.event({ type: "session.output_transcript.delta", delta: "Otis Redding, on the Pro Plus." });
  await p.advance(1_000);
  assert.equal(p.closed(), false, "its voice may still be playing");
  await p.advance(3_000);
  assert.equal(p.closed(), true, "a few seconds after its word, not fifteen");
  await p.advance(3_000);
  assert.equal(p.state(), "Back to the music.");
  // The desk silent after the work: six seconds, then the music anyway.
  p = await run("play_playlist", { output: "{}", started: "Pro Plus" });
  await p.event({ type: "session.input_transcript.delta", delta: "" });
  await p.advance(5_000);
  assert.equal(p.closed(), false);
  // A SKIP OR A PAUSE IS ITS OWN ANSWER (the owner, the same night: "it
  // should move to music right there and then rather than waiting"): no
  // word from the desk is waited for.
  p = await run("playback_control", { output: "{}", acted: "Pro Plus" });
  assert.equal(p.closed(), false);
  await p.advance(400);
  assert.equal(p.closed(), true, "at once");
  assert.ok(JSON.parse(p.calls.find((c) => c.path === "/talk/closed").body).hf.some((l) => l.startsWith("done in this room: back to the music at once")));
  await p.advance(3_000);
  assert.equal(p.state(), "Back to the music.");
  // Another room's music, or a question, keeps the line for the quiet seconds.
  p = await run("playback_control", { output: "{}", acted: "Ultra" });
  await p.event({ type: "session.output_transcript.delta", delta: "Skipped on the Ultra." });
  await p.advance(8_000);
  assert.equal(p.closed(), false);
  p = await run("now_playing", { output: "{}" });
  await p.event({ type: "session.output_transcript.delta", delta: "Otis Redding." });
  await p.advance(8_000);
  assert.equal(p.closed(), false);
  await p.advance(10_000);
  assert.equal(p.closed(), true, "the quiet seconds, as before");
});

// A VISIT, THEN BACK (the owner, 2026-12-02: "the talk page shows up and once
// we hang up (go back to music) that the talk page or main page returns").
test("on the TV a line that closed as meant goes back where it came from after two seconds; a failed line, a press, a key, or nowhere to go stay", async () => {
  const data = { ...HF, "data-idle2": "15000", "data-return": "1" };
  const goodbye = async (p) => {
    await p.settle();
    await p.event({ type: "session.started" });
    await p.event({ type: "session.resumed" });
    await p.event({ type: "session.input_transcript.delta", delta: "Back to the music." });
    await p.advance(1_000);
    assert.equal(p.closed(), true);
  };
  // From the TV page's song display, left a moment ago: the note goes back with the screen.
  let backs = 0, store = {};
  let p = page({ data, standby: true, store, history: { length: 2, back: () => { backs += 1; } } });
  store["tv:from"] = JSON.stringify({ v: "dis", f: "mic", at: p.clock.t - 2_000 });
  p = page({ data, standby: true, store, history: { length: 2, back: () => { backs += 1; } } });
  await goodbye(p);
  await p.event({ type: "session.closed", reason: "close_requested" });
  assert.equal(p.state(), "Back to the music.", "the line this screen closed says why, also when OpenAI answers the close");
  await p.advance(1_900);
  assert.equal(backs, 0, "the words can be read first");
  await p.advance(200);
  assert.equal(backs, 1);
  assert.equal(store["tv:view"], "dis");
  assert.equal(store["tv:focus"], "mic");

  // The quiet seconds go back too; a note from another time is not used.
  backs = 0; store = { "tv:from": JSON.stringify({ v: "dis", f: "mic", at: 1_000_000 - 60_000 }) };
  p = page({ data, standby: true, store, history: { length: 2, back: () => { backs += 1; } } });
  await p.settle();
  await p.event({ type: "session.started" });
  await p.advance(16_000);
  await p.advance(5_000);
  assert.equal(p.state(), "Hung up after 15 quiet seconds.");
  assert.equal(backs, 1);
  assert.equal(store["tv:view"], undefined);

  // A press in the two seconds keeps the screen (and opens a line again); so does a key of the remote.
  for (const how of ["talk", "key"]) {
    backs = 0;
    p = page({ data, standby: true, store: {}, history: { length: 2, back: () => { backs += 1; } } });
    await goodbye(p);
    await p.advance(3_000);
    assert.equal(p.state(), "Back to the music.");
    await p[how]();
    await p.advance(5_000);
    assert.equal(backs, 0, how);
  }

  // A line that failed stays, so its reason can be read.
  backs = 0;
  p = page({ data, standby: true, store: {}, history: { length: 2, back: () => { backs += 1; } } });
  await p.settle();
  await p.event({ type: "session.started" });
  await p.event({ type: "session.closed", reason: "connection_lost" });
  await p.advance(10_000);
  assert.equal(p.state(), "The line dropped.");
  assert.equal(backs, 0);

  // Nowhere to go back to; and the phone, whose Talk is a tab.
  backs = 0;
  p = page({ data, standby: true, store: {}, history: { length: 1, back: () => { backs += 1; } } });
  await goodbye(p);
  await p.advance(6_000);
  const { "data-return": _, ...phone } = data;
  p = page({ data: phone, standby: true, store: {}, history: { length: 5, back: () => { backs += 1; } } });
  await goodbye(p);
  await p.advance(6_000);
  assert.equal(backs, 0);
});

test("the last turns of a visit are kept on the screen's own storage and shown dimmed at the next one, for two hours", async () => {
  const data = { ...HF, "data-idle2": "15000", "data-return": "1" };
  const store = {};
  let p = page({ data, standby: true, store, hist: true, history: { length: 2, back() {} } });
  await p.settle();
  await p.event({ type: "session.started" });
  await p.event({ type: "session.resumed" });
  await p.event({ type: "session.input_transcript.delta", delta: "Who plays drums on this?" });
  await p.event({ type: "session.output_transcript.delta", delta: "Al Jackson Jr." });
  assert.deepEqual(p.turns(), ["turn you: Who plays drums on this?", "turn desk: Al Jackson Jr."]);
  await p.advance(40_000);
  assert.equal(p.closed(), true);
  assert.deepEqual(JSON.parse(store["talk:hist"]).rows, [["you", "Who plays drums on this?"], ["desk", "Al Jackson Jr."]]);
  assert.ok(!p.calls.some((c) => /drums|Jackson/.test(String(c.body))), "nothing of it goes to the house");

  // The next visit, an hour on: the old turns first, dimmed.
  const kept = JSON.parse(store["talk:hist"]);
  store["talk:hist"] = JSON.stringify({ ...kept, at: 1_000_000 - 3_600_000 });
  p = page({ data, standby: true, store, hist: true });
  assert.deepEqual(p.turns(), ["turn you old: Who plays drums on this?", "turn desk old: Al Jackson Jr."]);
  // Three hours on: gone.
  store["talk:hist"] = JSON.stringify({ ...kept, at: 1_000_000 - 3 * 3_600_000 });
  p = page({ data, standby: true, store, hist: true });
  assert.deepEqual(p.turns(), []);
});

// THE TV'S MICROPHONE IS FAINT (measured 2026-12-02 after "it can't hear me").
test("on a page that asks for it the line is sent the microphone made louder; a graph that does not run gives the plain one back", async () => {
  const data = { ...HF, "data-idle2": "15000", "data-micgain": "10" };
  const made = [];
  const ctxOf = (state) => class {
    constructor() { this.state = state; this.gain = null; made.push(this); }
    createGain() { return (this.gain = { gain: { value: 1 }, connect() {} }); }
    createDynamicsCompressor() { const v = () => ({ value: 0 }); return { threshold: v(), knee: v(), ratio: v(), attack: v(), release: v(), connect() {} }; }
    createMediaStreamDestination() { const t = { loud: true }; return { stream: { getTracks: () => [t], getAudioTracks: () => [t] } }; }
    createMediaStreamSource() { return { connect() {} }; }
    createAnalyser() { throw new Error("no meter in this test"); }
    resume() {} close() { this.closed = true; }
  };
  // The graph runs: the line has the louder track, and the timings say so.
  let p = page({ data, standby: true, window: { addEventListener() {}, AudioContext: ctxOf("running") } });
  await p.settle();
  await p.event({ type: "session.started" });
  assert.equal(p.senders.length, 1);
  assert.equal(p.senders[0].track.loud, true);
  assert.equal(made.find((c) => c.gain)?.gain.gain.value, 10);
  await p.advance(3_000);
  assert.equal(p.senders[0].track.loud, true, "a running graph is kept");
  await p.advance(20_000);
  const line = JSON.parse(p.calls.find((c) => c.path === "/talk/closed").body).hf.find((l) => l.startsWith("microphone:"));
  assert.match(line, /sent x10 \+/);
  assert.ok(made.some((c) => c.gain && c.closed), "the graph is closed with the line");

  // The graph never runs (a browser that keeps it suspended): the plain microphone within two seconds.
  made.length = 0;
  p = page({ data, standby: true, window: { addEventListener() {}, AudioContext: ctxOf("suspended") } });
  await p.settle();
  await p.event({ type: "session.started" });
  assert.equal(p.senders[0].track.loud, true);
  await p.advance(2_100);
  assert.equal(p.senders[0].track, p.track, "the plain microphone's own track");
  await p.advance(20_000);
  assert.match(JSON.parse(p.calls.find((c) => c.path === "/talk/closed").body).hf.find((l) => l.startsWith("microphone:")), /sent as it is \+/);

  // No AudioContext at all, or a page that asks for no gain: as before.
  p = page({ data, standby: true });
  await p.settle();
  assert.equal(p.senders[0].track, p.track);
});
