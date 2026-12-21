// THE TABLET LOOK (tablet.js, touch.js; the owner, 2026-12-20: "i like the
// tablet look", "yes build it properly", and before it: "i assume if we keep
// it that the phone and tv page will remain the same"). Both sides are held
// here: a browser that came in by the tablet door gets the TV's screens by
// touch, and everything else gets the TV's screens as they were.
import { test } from "node:test";
import assert from "node:assert/strict";

import worker from "../worker.js";
import { renderTvTalk } from "../tvpages.js";
import { talkScript } from "../programs.js";
import { makeEnv, installFetch } from "./harness.js";

const KEY = "abcdefabcdefabcdefabcdef";
const SECRET = "helper-secret-000000000000";
const P6 = "0000000000000000000006";
function env(more = {}) {
  return Object.assign(makeEnv(), { PROGRAM_LIBRARY_KEY: KEY, HOUSE_TZ: "America/Los_Angeles", HELPER_SECRET: SECRET, OPENAI_API_KEY: "sk-test",
    ROOM_DEVICES: JSON.stringify(["Pro Plus", "Ultra", "Living Room"]),
    WIIM_SPEAKERS: JSON.stringify({ "Pro Plus": "192.168.4.45", Ultra: "192.168.4.69" }),
    ENDLESS: JSON.stringify({ mode: "live", dailyRuns: 20, presets: [{ button: 6, dj: "sessions", playlist: P6 }] }) }, more);
}
const reading = (e, slug = "pro-plus") => e.PROGRAMS.put(`reading:${slug}`, JSON.stringify({ at: new Date().toISOString(), by: "helper",
  presets: [{ btn: 6, name: "Sessions", source: "Spotify" }, { btn: 10, name: "KQED-FM", source: "newTuneIn" }] }));
const IPAD = "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const APP = "Mozilla/5.0 (Linux; Android 12) Chrome/120.0 Safari/537.36 fmwaxTV/1.6";
const call = (e, path, { cookie = "", ua = IPAD, method = "GET", manual = false } = {}) => worker.fetch(new Request(`https://x.test/buttons/${KEY}${path}`,
  { method, headers: { "user-agent": ua, ...(cookie ? { cookie } : {}) }, redirect: manual ? "manual" : "follow" }), e, { waitUntil() {} });
const page = async (e, path, opts) => { const r = await call(e, path, opts); assert.equal(r.status, 200, path); return r.text(); };
const TAB = "fmtab=1";
// Talk's screen as it opens: its own tag, not the scripts that read it.
const talkTag = (html) => /<main class="tvd talk"[^>]*>/.exec(html)[0];
// What only a tablet's screen carries.
const MARKS = ['<html lang="en" class="touch"', "NOTHING STAYS AMBER", "apple-mobile-web-app-capable", 'class="tabask"', 'class="bvol"', "data-tabhf", 'id="tabvoice"', "This tablet"];
const SCREENS = ["/tv?room=pro-plus", "/tv?room=living-room", "/tv/djs?room=pro-plus", "/tv/dj/sessions?room=pro-plus", "/tv/about?room=pro-plus",
  "/tv/shelf?room=pro-plus", "/tv/favorites?room=pro-plus", "/tv/reading?room=pro-plus"];

test("the door: a cookie for a year and the TV's page; ?off=1 takes it away and opens the phone's pages; a wrong key is a 404", async () => {
  const e = env();
  const on = await call(e, "/tablet?room=pro-plus", { manual: true });
  assert.equal(on.status, 303);
  assert.equal(on.headers.get("location"), `/buttons/${KEY}/tv?room=pro-plus`);
  assert.match(on.headers.get("set-cookie"), /^fmtab=1; Path=\/; Max-Age=31536000; SameSite=Lax; Secure$/);
  assert.equal((await call(e, "/tablet?room=../x", { manual: true })).headers.get("location"), `/buttons/${KEY}/tv`, "a room that is not a slug is dropped");
  const off = await call(e, "/tablet?off=1", { manual: true, cookie: TAB });
  assert.equal(off.headers.get("location"), `/buttons/${KEY}/wiim`);
  assert.match(off.headers.get("set-cookie"), /^fmtab=; Path=\/; Max-Age=0;/);
  assert.equal((await worker.fetch(new Request(`https://x.test/buttons/${"z".repeat(24)}/tablet`), e, { waitUntil() {} })).status, 404);
  assert.equal((await call(e, "/tablet", { method: "POST", manual: true })).status, 405);
});

test("without the cookie every TV screen is the TV's: no mark of a tablet, the remote's words", async () => {
  const e = env({ TALK_HANDSFREE: "trial" });
  await reading(e);
  const f = installFetch();
  try {
    for (const ua of [IPAD, APP]) {
      for (const path of [...SCREENS, ...(ua === APP ? ["/tv/talk?room=pro-plus"] : [])]) {
        const html = await page(e, path, { ua });
        for (const m of MARKS) assert.ok(!html.includes(m), `${path}: ${m}`);
      }
    }
    const home = await page(e, "/tv?room=pro-plus");
    assert.ok(home.includes('data-open="voice" aria-label="Voice: how to say it"'), "a browser on the TV: the voice help");
    const dj = await page(e, "/tv/dj/sessions?room=pro-plus");
    assert.match(dj, /<p class="sayit">.*Press <b>Guide<\/b> and say/s);
    const about = await page(e, "/tv/about?room=pro-plus", { ua: APP });
    assert.ok(about.includes('aria-label="The remote"><h2>The remote</h2>') && about.includes('<p class="tvapp" hidden></p>'));
    const talk = await page(e, "/tv/talk?room=pro-plus", { ua: APP });
    assert.ok(talkTag(talk).includes('data-preopen="1"') && talkTag(talk).includes('data-handsfree="1"') && talkTag(talk).includes("data-micgain="), "the TV's hands-free and louder microphone");
    assert.ok(talk.includes('"Hold " + key') && talk.includes('"press " + key + " to cut in"') && talk.includes('<span class="hk">Hold OK</span>'));
    // And a browser is still sent back from Talk.
    assert.equal((await call(e, "/tv/talk?room=pro-plus", { manual: true })).status, 303);
  } finally { f.restore(); }
});

test("with the cookie every TV screen is drawn by touch, and each script carries the page's nonce", async () => {
  const e = env();
  await reading(e);
  const f = installFetch();
  try {
    for (const path of SCREENS) {
      const r = await call(e, path, { cookie: TAB });
      const html = await r.text();
      assert.ok(html.startsWith('<!doctype html>\n<html lang="en" class="touch">'), path);
      assert.equal(html.split("NOTHING STAYS AMBER").length, 2, `${path}: the tablet's script, once`);
      assert.ok(html.includes('<meta name="apple-mobile-web-app-capable" content="yes">'), `${path}: opens without the browser's bars from a home screen`);
      const nonce = /'nonce-([0-9a-f]+)'/.exec(r.headers.get("content-security-policy"))[1];
      assert.equal((html.match(/<script>/g) ?? []).length, 0, `${path}: no script without its nonce`);
      assert.ok(html.split(`<script nonce="${nonce}">`).length > 2, path);
    }
  } finally { f.restore(); }
});

test("the home by touch: the volume for the room shown, Talk on the microphone, no remote's voice help", async () => {
  const e = env();
  await reading(e);
  const f = installFetch();
  try {
    const home = await page(e, "/tv?room=pro-plus", { cookie: TAB });
    assert.ok(home.includes('<div class="bvol" data-name="Pro Plus" hidden><button type="button" class="iconbtn" data-vol="down" aria-label="Quieter">−</button>'));
    assert.ok(home.includes('<i class="bbreak"></i>'), "the band's second line, upright");
    assert.ok(home.includes(`<a class="room mic" data-f="mic" href="/buttons/${KEY}/tv/talk?room=pro-plus" aria-label="Talk">`));
    assert.ok(!home.includes('data-open="voice"'));
    // A house without Talk: no microphone at all on a tablet.
    const quiet = env({ OPENAI_API_KEY: "" });
    await reading(quiet);
    const none = await page(quiet, "/tv?room=pro-plus", { cookie: TAB });
    assert.ok(!none.includes('class="room mic"'));
  } finally { f.restore(); }
});

test("a DJ by touch: a box to type the ask, sent as an idea's button sends it; remembered on this tablet", async () => {
  const e = env();
  const f = installFetch();
  try {
    const dj = await page(e, "/tv/dj/sessions?room=pro-plus", { cookie: TAB });
    assert.ok(dj.includes(`<form method="post" action="/buttons/${KEY}/tv/dj/sessions" class="tabask"><input type="hidden" name="do" value="words"><input type="hidden" name="room" value="pro-plus">`));
    assert.match(dj, /<input type="text" name="words" maxlength="200" required [^>]*placeholder="Type [^"]+…">/);
    assert.ok(!dj.includes('class="sayit"') && !dj.includes("Press <b>Guide</b>"));
    for (const writer of ["the-librarian"]) {
      const w = await page(e, `/tv/dj/${writer}?room=pro-plus`, { cookie: TAB });
      assert.ok(w.includes("on this tablet.</p>") && !w.includes("on this TV.</p>"));
      assert.ok(w.includes('placeholder="Type what it&#39;s about…"'));
    }
  } finally { f.restore(); }
});

test("About by touch: this tablet, the phone's pages, and the way out", async () => {
  const e = env();
  const f = installFetch();
  try {
    const about = await page(e, "/tv/about?room=pro-plus", { cookie: TAB });
    assert.ok(about.includes('<section class="ablock" aria-label="This tablet"><h2>This tablet</h2>'));
    assert.ok(about.includes(`<a class="pill" href="/buttons/${KEY}/wiim">The phone’s pages</a><a class="pill" href="/buttons/${KEY}/tablet?off=1">Switch the tablet look off</a>`));
    assert.ok(!about.includes("The remote</h2>") && !about.includes('class="tvapp"'), "the TV app's line would be filled in by the screen's script");
  } finally { f.restore(); }
});

test("Talk by touch: held with a finger, no hands-free unless its own switch is on, never the louder microphone", async () => {
  const e = env({ TALK_HANDSFREE: "trial" });
  const f = installFetch();
  try {
    const held = await page(e, "/tv/talk?room=pro-plus", { cookie: TAB });
    assert.ok(talkTag(held).includes('data-preopen="1"') && !talkTag(held).includes("data-handsfree") && !talkTag(held).includes("data-micgain"), "held: the line opens with the screen, the hold is the touch");
    assert.ok(held.includes('<button class="pill tabhf" type="button" data-tabhf="0" aria-pressed="false">Hands-free: off</button>'));
    assert.ok(held.includes('<span class="hk">Hold</span>') && held.includes('rest: ["Hold", "and speak"]') && held.includes('"hold to say more"'));
    assert.ok(held.includes('<p class="tabvoice" id="tabvoice" hidden>'), "the line for a voice the iPad holds back");
    assert.ok(!held.includes("press Guide") && !held.includes("Hold OK") && !held.includes('"Hold " + key'), "nothing of the remote");
    const free = await page(e, "/tv/talk?room=pro-plus", { cookie: `${TAB}; fmtabhf=1` });
    assert.ok(talkTag(free).includes('data-handsfree="1"') && !talkTag(free).includes("data-preopen") && !talkTag(free).includes("data-micgain"), "hands-free waits for one tap");
    assert.ok(free.includes('data-tabhf="1" aria-pressed="true">Hands-free: on</button>'));
    assert.ok(free.includes('<span class="hk">Tap</span><span class="hs">then just speak</span>') && free.includes("Tap the button once, then just speak."));
    assert.ok(free.includes('"tap to cut in"') && free.includes('rest: ["Tap", "to talk again"]'));
    // The script keeps that line while Talk's own script writes its idle words.
    assert.ok(talkScript().includes('"Hold the button and speak."'), "touch.js looks for these words");
    // A house without the hands-free setting has no switch, and the cookie does nothing.
    const plain = env();
    const p = await page(plain, "/tv/talk?room=pro-plus", { cookie: `${TAB}; fmtabhf=1` });
    assert.ok(!p.includes('data-tabhf="') && !talkTag(p).includes("data-handsfree"));
  } finally { f.restore(); }
});

test("the renderers alone: Talk's words for a remote unless told it is a tablet", () => {
  const tv = renderTvTalk({ base: "/b", devices: ["Pro Plus"] });
  const tab = renderTvTalk({ base: "/b", devices: ["Pro Plus"], touch: true });
  assert.ok(tv.includes('<p class="thelp">Quick commands without Talk: press Guide on any other screen</p></footer>'));
  assert.ok(!tab.includes('class="thelp"'));
});
