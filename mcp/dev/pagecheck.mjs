// THE PAGES IN A BROWSER, AS DEPLOYED (2026-10-12). From a15a3548 the bar's
// script threw over every Spotify answer for a day and a half with every test
// green: the tests run the source, the deploy runs wrangler's bundle, and only
// the bundle wraps an inner function in a __name the page does not have. So
// this builds that bundle (wrangler's dry run, the deploy's own version),
// serves the preview house from it, opens every tab in headless Chromium, and
// hands the bar every kind of answer it draws — with its panel shut and open.
// Any script error, or a page refused by its own CSP, fails the deploy.
//
//   node dev/pagecheck.mjs              the check (npm run deploy runs it first)
//   node dev/pagecheck.mjs --mcp <dir>  bundle another checkout's mcp/ instead
//
// It needs Playwright, which lives in tools/browser/ and is the author's tooling:
// a house without it is told so and not stopped.
import { mkdtempSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import { Console } from "node:console";

import { makePreview, serve, KEY, PROGRAMS } from "./preview.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const at = process.argv.indexOf("--mcp");
const MCP = resolve(at > 0 ? process.argv[at + 1] : join(HERE, ".."));
const PLAYWRIGHT = join(HERE, "..", "..", "tools", "browser", "node_modules", "playwright", "index.mjs");
const PORT = Number(process.env.PAGECHECK_PORT) || 8797;
const BASE = `http://localhost:${PORT}`;
const ROOM = `/buttons/${KEY}`;

// THIS CHECK'S OWN VOICE (found 2026-11-15, with wrangler 4.162.0): the
// deploy's bundle brings stand-ins for Node's parts, and loaded here they take
// the place of Node's own `process`, so the plain console printed into a
// stand-in that shows nothing. The check still stopped a bad deploy by its
// exit code, but said nothing of what it found. This console holds Node's own
// streams from before the bundle is loaded.
const { log, error } = new Console({ stdout: process.stdout, stderr: process.stderr });
const quit = process.exit.bind(process);

if (!existsSync(PLAYWRIGHT)) {
  log("pagecheck: skipped — Playwright is not installed (npm install in tools/browser/).");
  quit(0);
}

// The deploy's bundle: the same wrangler, the same config, nothing uploaded.
const out = mkdtempSync(join(tmpdir(), "pagecheck-"));
process.on("exit", () => rmSync(out, { recursive: true, force: true }));
execFileSync("npx", ["--yes", "wrangler@4.162.0", "deploy", "--dry-run", "--outdir", out],
  { cwd: MCP, stdio: ["ignore", "ignore", "inherit"] });
const mod = await import(pathToFileURL(join(out, "worker.js")).href);

const env = await makePreview({ base: BASE, mod });
const server = serve(env, { port: PORT, base: BASE, mod });
await new Promise((r) => server.once("listening", r));

const { chromium } = await import(pathToFileURL(PLAYWRIGHT).href);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
let errors = [];
page.on("pageerror", (e) => errors.push(String(e.message ?? e)));
page.on("console", (m) => {
  // A missing picture or font is not a script error; a refused script is.
  if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(m.text());
});

function houseButtons(e) {
  try { return (typeof e.BUTTONS === "string" ? JSON.parse(e.BUTTONS) : e.BUTTONS) ?? []; } catch { return []; }
}
// Every tab and every kind of page a phone opens.
const slug = PROGRAMS[4].slug;
const PAGES = [
  ["DJs", `${ROOM}/djs`], ["Which DJ?", `${ROOM}/djs/map`], ["Speakers", `${ROOM}/wiim`],
  ["Talk", `${ROOM}/talk`], ["Use", `${ROOM}/use`], ["Spotify", `${ROOM}/spotify`], ["House rules", `${ROOM}/rules`], ["Readings", `${ROOM}/readings`],
  ["Shelf", `/notes/${KEY}`], ["Favorites", `/notes/${KEY}/favorites`], ["Just played", `/notes/${KEY}/favorites/just`],
  ["a programme, keyed", `${ROOM}/programs/${slug}`], ["a programme, public", `/programs/${slug}`],
  // Soul on 8 since the Selector was cut (2026-10-15). The optional words
  // box beside Play endless (the merges, 2026-10-13) had Soul's page; Vibe
  // and Soul both hold a house preset now, where a page draws no box, so
  // Deep Dive's required one is the box checked.
  ["an endless DJ", `${ROOM}/soul`], ["the guest DJ's", `${ROOM}/pub-rock`], ["Deep Dive", `${ROOM}/deep-dive`],
  // Comedy's page (asked sets only) went with Comedy, 2026-10-13; the
  // Professor's, the writer's, with him, 2026-10-15.
  ["a writer", `${ROOM}/the-librarian`],
  // The TV page (MC-46, tv.js): no bar, its own script; a WiiM's twelve keys
  // and an Echo's house presets.
  ["the TV page", `${ROOM}/tv`], ["the TV page, an Echo", `${ROOM}/tv?room=living-room`],
  // And its Shelf (tvpages.js). The dials' page needs the settings store,
  // which this check has none of: test/tv.test.js draws it.
  ["the TV's Shelf", `${ROOM}/tv/shelf?room=pro-plus`], ["the TV's Favorites", `${ROOM}/tv/favorites?room=pro-plus`],
  // The DJs on the TV (tvdj.js): the list, a writer's screen and a guest's.
  ["the TV's DJs", `${ROOM}/tv/djs?room=pro-plus`], ["the TV, the Librarian", `${ROOM}/tv/dj/the-librarian?room=pro-plus`],
  ["the TV, Genre", `${ROOM}/tv/dj/genre?room=pro-plus`],
  // Talk on the TV is the fmwax TV app's alone (2026-11-19): a browser is
  // sent back to the TV page, so these go as the app, by its user agent.
  ["the TV page, in the app", `${ROOM}/tv`, "app"], ["the TV, Talk", `${ROOM}/tv/talk?room=pro-plus`, "app"],
  ["the TV, About", `${ROOM}/tv/about?room=pro-plus`, "app"],
  // The tablet look (tablet.js, touch.js): the TV's screens by touch, each
  // with the tablet's sheet and script, for a browser with its cookie.
  ["a tablet, home", `${ROOM}/tv?room=pro-plus`, "tablet"], ["a tablet, a DJ", `${ROOM}/tv/dj/soul?room=pro-plus`, "tablet"],
  ["a tablet, a writer", `${ROOM}/tv/dj/the-librarian?room=pro-plus`, "tablet"], ["a tablet, Talk", `${ROOM}/tv/talk?room=pro-plus`, "tablet"],
  ["a tablet, About", `${ROOM}/tv/about?room=pro-plus`, "tablet"], ["a tablet, the Shelf", `${ROOM}/tv/shelf?room=pro-plus`, "tablet"],
  // The archive's page only in a house with an archive preset (the owner's
  // switched off 2026-11-05, Sessions on 6): anywhere else it is a 404.
  ...(houseButtons(env).some((b) => b.archive) ? [["the archive", `${ROOM}/archive`]] : []),
];

// What the bar can be handed: every state barWords and view() tell apart, on
// top of the house's own answer (its speakers, its picker, the helper's line).
const t = Date.now();
const SAMPLES = {
  "playing, an endless preset": { state: "playing", device: "Pro Plus", track: "Green Onions", artists: "Booker T. & the M.G.'s",
    preset: { btn: 8, name: "Soul", dj: "soul", endless: true }, speakerPreset: { btn: 8, name: "Soul", endless: true },
    who: { dj: "soul", name: "Soul", kind: "house", btn: 8, endless: true }, pausable: "Pro Plus", live: "Pro Plus",
    song: "https://open.spotify.com/track/x", list: "https://open.spotify.com/playlist/y", art: "https://i.scdn.co/image/x" },
  "playing, a request with its DJ": { state: "playing", device: "Pro Plus", track: "Cry Tough", artists: "Alton Ellis", guest: true,
    btn: 1, preset: { btn: 1, name: "Requests · Spotify" }, who: { kind: "request", dj: "hank", name: "Hank", btn: 1 }, pausable: "Pro Plus" },
  "playing, the guest DJ": { state: "playing", device: "Pro Plus", track: "Roxette", artists: "Dr. Feelgood", lane: 3,
    preset: { btn: 3, name: "Guest DJ · Pub Rock", dj: "pub-rock", lane: true, endless: true }, who: { dj: "pub-rock", name: "Pub Rock", kind: "guest", btn: 3, endless: true },
    pausable: "Pro Plus" },
  "playing on another speaker": { state: "playing", device: "Master Bedroom", track: "X", artists: "Y", from: "a playlist",
    pausable: "Master Bedroom", pick: { name: "Pro Plus", slug: "pro-plus", why: "tap" } },
  "playing, no names": { state: "playing", device: null, track: null, artists: null },
  "quiet": { state: "quiet" },
  "quiet, the bar's own pause": { state: "quiet", paused: { track: "Cry Tough", artists: "Alton Ellis", device: "Pro Plus", again: true,
    preset: { btn: 1, name: "Requests · Spotify", dj: "Hank" }, song: "https://open.spotify.com/track/x" } },
  "Tidal, read by the helper": { state: "quiet", lan: { at: t, hands: true, speakers: { "Pro Plus": { state: "play", source: "Tidal",
    track: "Just Like Honey", artists: "The Jesus and Mary Chain" } } }, lanBand: { speaker: "Pro Plus", btn: 2, name: "Requests · Tidal", state: "play" } },
  "the radio, read by the helper": { state: "quiet", lan: { at: t, hands: true, speakers: { "Pro Plus": { state: "play", source: "newTuneIn",
    station: "WNYC-FM" } } } },
  "Spotify stopped on a WiiM, its preset known": { state: "quiet", lan: { at: t, hands: true, speakers: { "Pro Plus": { state: "stop",
    source: "Spotify", track: "Cruel to Be Kind", preset: { btn: 3, name: "Guest DJ · Pub Rock", lane: true, endless: true },
    list: "https://open.spotify.com/playlist/SAMPLEPLAYLIST00000002",
    who: { dj: "pub-rock", name: "Pub Rock", kind: "guest", btn: 3, endless: true } } } } },
  "the helper off": { state: "quiet", helper: "off", lan: undefined },
  "throttled": { state: "throttled", mins: 40 },
  "throttled, Tidal read by the helper": { state: "throttled", mins: 40, notice: "Spotify is limiting", lan: { at: t, hands: true, speakers: {
    "Pro Plus": { state: "pause", source: "Tidal", track: "My Funny Valentine", artists: "Chet Baker" } } } },
  "unknown": { state: "unknown" },
  "nothing at all": {},
};

let failed = 0;
const APP_UA = "Mozilla/5.0 (Linux; Android 12; BRAVIA) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36 fmwaxTV/1.6";
for (const [name, path, as] of PAGES) {
  errors = [];
  await page.setExtraHTTPHeaders(as === "app" ? { "user-agent": APP_UA } : {});
  // The tablet door's cookie, as the browser's own (a header set by hand is not sent on a navigation).
  if (as === "tablet") await page.context().addCookies([{ name: "fmtab", value: "1", url: BASE }]);
  else await page.context().clearCookies({ name: "fmtab" });
  const res = await page.goto(BASE + path, { waitUntil: "load" });
  if (as === "tablet" && !(await page.evaluate(() => document.documentElement.classList.contains("touch")))) errors.push("not drawn by touch");
  if (!res || res.status() !== 200) errors.push(`answered ${res ? res.status() : "nothing"}`);
  else if (new URL(page.url()).pathname !== new URL(BASE + path).pathname) errors.push(`sent on to ${new URL(page.url()).pathname}`);
  await page.waitForFunction(() => {
    const one = document.querySelector("[data-nowbar] .nb1");
    return !one || one.textContent !== "Reading what is playing…";
  }, null, { timeout: 5000 }).catch(() => errors.push("the bar never filled"));
  // One answer at a time: a pick in an answer can send the Speakers page to
  // that speaker, which is a navigation, not an error — the new page's own
  // errors still arrive through the listeners above.
  const thrown = [];
  for (const panel of ["panel shut", "panel open"]) {
    for (const [k, v] of Object.entries(SAMPLES)) {
      try {
        const e = await page.evaluate(async ({ v, open }) => {
          const bar = document.querySelector("[data-nowbar]");
          if (!bar || typeof window.__nowbar !== "function") return null;
          const house = await (await fetch(bar.getAttribute("data-now"), { cache: "no-store" })).json();
          const sheet = document.getElementById("nbsheet");
          if (open && sheet && sheet.hidden) bar.querySelector(".nbmore")?.click();
          const o = { ...house, ...v };
          const out = [];
          try { window.__nowbar(o); } catch (err) { out.push(`bar: ${err}`); }
          if (typeof window.__housedraw === "function") {
            try { window.__housedraw(o); } catch (err) { out.push(`page: ${err}`); }
          }
          return out;
        }, { v, open: panel === "panel open" });
        for (const x of e ?? []) thrown.push(`${panel}, ${k}: ${x}`);
      } catch (err) {
        if (!/Execution context was destroyed|navigation/i.test(String(err))) throw err;
        await page.waitForLoadState("load");
      }
    }
  }
  await page.waitForTimeout(150);
  const all = [...errors, ...thrown];
  if (all.length) failed += 1;
  log(`${all.length ? "FAIL" : "ok  "} ${name.padEnd(22)} ${path.replace(KEY, "KEY")}`);
  for (const e of all) log(`       ${String(e).slice(0, 300)}`);
}

// A PRESS, SENT FROM THE PAGE (the review, 2026-11-19; programs.js
// SUBMIT_GUARD), in the deploy's bundle: a key on the Speakers tab pressed
// with the house out of reach says so in place and gives the key back, and
// pressed with the house there goes on to the page the house names, or says
// the house's refusal in place.
{
  const key = "section.holds:not([hidden]) button.key.play";
  const press = [];
  try {
    await page.goto(`${BASE}${ROOM}/wiim`, { waitUntil: "load" });
    if (await page.locator(key).count()) {
      await page.route("**/*", (r) => (r.request().method() === "POST" ? r.abort("internetdisconnected") : r.continue()));
      await page.locator(key).first().click();
      await page.waitForFunction(() => [...document.querySelectorAll("[role=alert]")].some((e) => !e.hidden && /could not be reached/.test(e.textContent)), null, { timeout: 5000 })
        .catch(() => press.push("out of reach: nothing was said in place"));
      if (!page.url().includes("/wiim")) press.push(`out of reach: the page left for ${page.url()}`);
      if (await page.locator(key).first().isDisabled()) press.push("out of reach: the key was not given back");
      await page.unroute("**/*");
      // The house's answer, either kind: its next page, or its refusal's
      // own sentence in place (the preview's key 1 no longer matches its
      // playlist, which is a refusal).
      await page.locator(key).first().click();
      await page.waitForFunction(() => /[?&](kp|hk)=/.test(location.search) ||
        [...document.querySelectorAll("[role=alert]")].some((e) => !e.hidden && e.textContent && !/could not be reached/.test(e.textContent)), null, { timeout: 20000 })
        .catch(() => press.push("in reach: neither the house's next page nor its refusal was shown"));
    }
  } catch (err) { press.push(String(err).slice(0, 200)); }
  if (press.length) failed += 1;
  log(`${press.length ? "FAIL" : "ok  "} ${"a press, in the page".padEnd(22)} ${ROOM.replace(KEY, "KEY")}/wiim`);
  for (const e of press) log(`       ${e}`);
}

await browser.close();
server.close();
if (failed) {
  error(`pagecheck: ${failed} of ${PAGES.length} pages and one press failed in the deploy's bundle. Not deployed.`);
  quit(1);
}
log(`pagecheck: ${PAGES.length} pages, the bar handed ${Object.keys(SAMPLES).length} answers on each, no script error.`);
quit(0);
