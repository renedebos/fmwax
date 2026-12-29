// UPDATES BY A CLICK (MC-34 stage 2, 2026-10-26). A house made by the Deploy
// button: its owner's GitHub copy given once on the setup page, a workflow
// committed once from GitHub's own page, then Run workflow for each new
// version, whose update.mjs takes everything new and keeps the house's own
// name and stores.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import worker from "../worker.js";
import { dayWords, githubRepo, houseVersion, latestVersion, turnOnLink, updateFacts, updateWorkflow, versionCode, versionLine, versionWords, WORKFLOW_PATH } from "../updates.js";
import { renderRules, renderSetup } from "../programs.js";
import { mergeConfig, update } from "../install/update.mjs";
import { makeEnv, makeHouseStore } from "./harness.js";
import { VERSION } from "../version.js";

const SOURCE = "https://github.com/someone/fmwax";
const SHA_NEW = "b".repeat(40);

test("a GitHub repository, however it is pasted; anything else is not one", () => {
  for (const v of ["github.com/you/fmwax-house2", "https://github.com/you/fmwax-house2", "https://github.com/you/fmwax-house2.git",
    "you/fmwax-house2", "  https://www.github.com/you/fmwax-house2/ "]) {
    assert.deepEqual(githubRepo(v), { slug: "you/fmwax-house2", web: "https://github.com/you/fmwax-house2" }, v);
  }
  for (const v of ["", "fmwax-house2", "https://gitlab.com/you/x", "github.com/you/x/tree/main", "you/..", "-you/x", "you/x?y=1"]) {
    assert.equal(githubRepo(v), null, v);
  }
});

test("the workflow: run by hand, the house's OWN updater on an exact commit it names, a pinned checkout, a commit only when something changed", () => {
  const wf = updateWorkflow(githubRepo(SOURCE));
  assert.match(wf, /^name: Get the latest version$/m);
  assert.match(wf, /^ {2}workflow_dispatch:$/m);
  assert.ok(!/schedule:|push:/.test(wf), "never by itself: one bad version must not reach every house at once");
  assert.match(wf, /SOURCE: https:\/\/github\.com\/someone\/fmwax$/m);
  assert.match(wf, /actions\/checkout@[0-9a-f]{40} # v7\.0\.1/);
  // THE HOUSE'S OWN UPDATER (the release audit, 2026-11-15): what has just
  // arrived upstream is copied in, never run here with leave to write.
  assert.match(wf, /^ {10}node mcp\/install\/update\.mjs "\$RUNNER_TEMP\/latest" \.$/m);
  assert.ok(!/node "\$RUNNER_TEMP\/latest\//.test(wf), "nothing is run from what was fetched");
  assert.ok(!wf.includes("git clone"), "an exact commit is fetched, not a branch's tip cloned");
  // The exact commit: fetched by its id (the form's, or the newest), said, and written into the commit made here.
  assert.match(wf, /^ {6}revision:$/m);
  assert.match(wf, /^ {10}REVISION: \$\{\{ inputs\.revision \}\}$/m, "through the environment, never pasted into the script");
  assert.match(wf, /grep -Eq '\^\[0-9a-f\]\{40\}\$'/, "a revision is a commit's whole id or nothing");
  assert.match(wf, /fetch -q --depth 1 "\$SOURCE" "\$\{REVISION:-HEAD\}"/);
  assert.match(wf, /REV=\$\(git -C "\$RUNNER_TEMP\/latest" rev-parse HEAD\)/);
  assert.match(wf, /echo "Taking \$SOURCE at \$REV"/);
  assert.match(wf, /git diff --cached --stat/, "what changes is shown before it is committed");
  assert.match(wf, /-m "Taken from \$SOURCE at \$REV\. To go back: run Get the latest version again with the 40 characters/);
  assert.match(wf, /^permissions:\n {2}contents: write$/m);
  assert.ok(!/\$\{\{[^}]*\}\}/.test(wf.split("run: |")[1]), "no expression inside the script itself");
  assert.match(wf, /git diff --cached --quiet; then echo "This house has the latest version already\."; exit 0; fi/);
  const link = turnOnLink(githubRepo("you/fmwax-house2"), githubRepo(SOURCE));
  assert.ok(link.startsWith(`https://github.com/you/fmwax-house2/new/main?filename=${WORKFLOW_PATH}&value=`));
  assert.equal(decodeURIComponent(link.split("&value=")[1]), wf);
});

test("update.mjs: everything of the latest comes in, what it dropped goes, the house's name, stores and .github stay", () => {
  const root = mkdtempSync(join(tmpdir(), "fmwax-update-"));
  try {
    const latest = join(root, "latest"), here = join(root, "here");
    const put = (dir, file, text) => { mkdirSync(join(dir, file, ".."), { recursive: true }); writeFileSync(join(dir, file), text); };
    const cfg = (o) => `// The Deploy to Cloudflare button's config\n${JSON.stringify(o, null, 2)}\n`;
    put(latest, "wrangler.jsonc", cfg({ name: "fmwax-house", main: "mcp/worker.js",
      kv_namespaces: [{ binding: "TOKENS" }, { binding: "PROGRAMS" }, { binding: "NEWSTORE" }],
      migrations: [{ tag: "v1" }, { tag: "v2" }, { tag: "v3" }], vars: { SOURCE_REPO: SOURCE } }));
    put(latest, "mcp/worker.js", "new worker");
    put(latest, "mcp/new-file.js", "new");
    put(latest, ".fmwax-copy", JSON.stringify({ from: SHA_NEW }));
    put(latest, "package.json", JSON.stringify({ name: "fmwax-house", scripts: { deploy: "npx wrangler@4.200.0 deploy" } }));
    put(latest, ".github/workflows/install-check.yml", "the author's own check");
    put(here, "wrangler.jsonc", cfg({ name: "fmwax-house2", main: "mcp/worker.js",
      kv_namespaces: [{ binding: "TOKENS", id: "t".repeat(32) }, { binding: "PROGRAMS", id: "p".repeat(32) }], migrations: [{ tag: "v1" }, { tag: "v2" }] }));
    put(latest, "mcp/version.js", `export const VERSION = "${SHA_NEW}";\nexport const VERSION_DAY = "2026-11-05";\nexport const UPDATED = false;\n`);
    put(here, "mcp/worker.js", "old worker");
    put(here, "mcp/gone.js", "dropped since");
    put(here, "package.json", JSON.stringify({ name: "fmwax-house2", scripts: { deploy: "npx wrangler@4.129.1 deploy" } }));
    put(here, ".github/workflows/update.yml", "this house's own updater");
    mkdirSync(join(here, ".git"));

    assert.equal(update(latest, here), SHA_NEW);
    assert.equal(readFileSync(join(here, "mcp/worker.js"), "utf8"), "new worker");
    assert.equal(readFileSync(join(here, "mcp/version.js"), "utf8"),
      `export const VERSION = "${SHA_NEW}";\nexport const VERSION_DAY = "2026-11-05";\nexport const UPDATED = true;\n`,
      "brought by its workflow: the house knows its updates are on (2026-11-05)");
    assert.ok(existsSync(join(here, "mcp/new-file.js")));
    assert.ok(!existsSync(join(here, "mcp/gone.js")), "what the latest dropped goes");
    assert.ok(existsSync(join(here, ".git")));
    assert.equal(readFileSync(join(here, ".github/workflows/update.yml"), "utf8"), "this house's own updater");
    assert.ok(!existsSync(join(here, ".github/workflows/install-check.yml")), "the author's checks stay the author's");
    const text = readFileSync(join(here, "wrangler.jsonc"), "utf8");
    assert.ok(text.startsWith("// The Deploy to Cloudflare button's config\n"));
    const merged = JSON.parse(text.split("\n").filter((l) => !l.startsWith("//")).join("\n"));
    assert.equal(merged.name, "fmwax-house2");
    assert.deepEqual(merged.kv_namespaces, [{ binding: "TOKENS", id: "t".repeat(32) }, { binding: "PROGRAMS", id: "p".repeat(32) }, { binding: "NEWSTORE" }],
      "its own stores kept; a new one left for the deploy to make");
    assert.deepEqual(merged.migrations.map((m) => m.tag), ["v1", "v2", "v3"], "the latest migrations");
    assert.equal(merged.vars.SOURCE_REPO, SOURCE);
    const pkg = JSON.parse(readFileSync(join(here, "package.json"), "utf8"));
    assert.deepEqual(pkg, { name: "fmwax-house2", scripts: { deploy: "npx wrangler@4.200.0 deploy" } });
    // Not a copy of fmwax: refused before anything is touched.
    rmSync(join(latest, "mcp/worker.js"));
    assert.throws(() => update(latest, here), /not a copy of fmwax/);
    assert.equal(readFileSync(join(here, "mcp/worker.js"), "utf8"), "new worker");
  } finally { rmSync(root, { recursive: true, force: true }); }
  // A house that named its own account or routes keeps them.
  assert.deepEqual(mergeConfig({ name: "a", kv_namespaces: [] }, { name: "b", account_id: "c".repeat(32), routes: [{ pattern: "music.example.org", custom_domain: true }] }),
    { name: "b", kv_namespaces: [], account_id: "c".repeat(32), routes: [{ pattern: "music.example.org", custom_domain: true }] });
});

// The setup page, on a house made by the button.
const KEY = "setup-key-0123456789abcdef";
const ORIGIN = "https://fmwax-house2.someone.workers.dev";
async function house({ source = SOURCE } = {}) {
  const e = makeEnv();
  e.HOUSE = (await makeHouseStore()).binding;
  e.SETUP_KEY = KEY;
  e.HOUSE_TZ = "America/Los_Angeles";
  if (source) e.SOURCE_REPO = source;
  return e;
}
const go = (e, path, { method = "GET", form = null, cookie = null } = {}) => worker.fetch(new Request(`${ORIGIN}${path}`, {
  method, redirect: "manual", headers: { ...(cookie ? { cookie } : {}), ...(method === "POST" ? { origin: ORIGIN } : {}) },
  body: form ? new URLSearchParams(form) : undefined }), e, null);
function githubRaw(from) {
  const inner = globalThis.fetch;
  const asked = [];
  globalThis.fetch = async (u, init) => {
    if (String(u).startsWith("https://raw.githubusercontent.com/")) { asked.push(String(u)); return Response.json({ from }); }
    return inner(u, init);
  };
  return { asked, restore: () => { globalThis.fetch = inner; } };
}

test("the Updates step: offered on a button house, the copy given once, then the two GitHub links; refused a bad address", async () => {
  const e = await house();
  const me = ((await go(e, "/setup/claim", { method: "POST", form: { key: KEY } })).headers.get("set-cookie") ?? "").split(";")[0];
  const raw = githubRaw(SHA_NEW);
  try {
    const list = await (await go(e, "/setup", { cookie: me })).text();
    assert.match(list, /Updates/);
    assert.match(list, /Turn on updates/);
    assert.equal(raw.asked[0], "https://raw.githubusercontent.com/someone/fmwax/main/.fmwax-copy");
    let page = await (await go(e, "/setup/updates", { cookie: me })).text();
    assert.match(page, /Your copy's address on GitHub/);
    // The author's own version.js says null; a copy's names its commit,
    // which is not the newest the stand-in GitHub gives.
    assert.match(page, VERSION ? /A newer version is out\./ : /not known yet/);
    // A visitor is sent to the claim; a bad address is refused in words.
    assert.equal((await go(e, "/setup/updates")).headers.get("location"), `${ORIGIN}/setup`);
    const bad = await go(e, "/setup/updates", { method: "POST", form: { repo: "my house" }, cookie: me });
    assert.equal(bad.status, 400);
    assert.match(await bad.text(), /not a GitHub repository&#39;s address/);
    const r = await go(e, "/setup/updates", { method: "POST", form: { repo: "github.com/you/fmwax-house2" }, cookie: me });
    assert.equal(r.headers.get("location"), "/setup/updates?saved=1#turn-on");
    page = await (await go(e, "/setup/updates?saved=1", { cookie: me })).text();
    assert.match(page, /href="\/setup\/updates\/on"/);
    assert.match(page, /href="https:\/\/github\.com\/you\/fmwax-house2\/actions\/workflows\/update\.yml"/);
    assert.match(page, /Commit changes/);
    assert.match(page, /Run workflow/);
    assert.match(await (await go(e, "/setup", { cookie: me })).text(), /Turn on updates/, "the copy given, not yet turned on");
    // Turning on goes through the house, which notes it, then to GitHub's
    // new-file page; step 1 then folds away (2026-10-26: it stayed, since a
    // private copy cannot be read). A visitor is sent to the claim.
    assert.equal((await go(e, "/setup/updates/on")).headers.get("location"), `${ORIGIN}/setup`);
    const on = await go(e, "/setup/updates/on", { cookie: me });
    assert.equal(on.status, 303);
    assert.ok(on.headers.get("location").startsWith("https://github.com/you/fmwax-house2/new/main?filename=.github/workflows/update.yml&value="));
    page = await (await go(e, "/setup/updates", { cookie: me })).text();
    assert.match(page, /<summary>Turn updates on again<\/summary>/);
    assert.ok(page.indexOf("Turn updates on again") > page.indexOf("Get the latest version, whenever"), "folded under step 2");
    const after = await (await go(e, "/setup", { cookie: me })).text();
    assert.match(after, VERSION ? /A newer version is out/ : /From you\/fmwax-house2/);
    assert.doesNotMatch(after, /Turn on updates/);
    // Another copy: turned on again for that one.
    await go(e, "/setup/updates", { method: "POST", form: { repo: "you/other-house" }, cookie: me });
    assert.match(await (await go(e, "/setup", { cookie: me })).text(), /Turn on updates/);
    assert.equal(raw.asked.length, 1, "the newest version read once an hour, not on every look");
  } finally { raw.restore(); }
});

test("a house from the terminal or the author's own has no Updates step", async () => {
  const e = await house({ source: null });
  const me = ((await go(e, "/setup/claim", { method: "POST", form: { key: KEY } })).headers.get("set-cookie") ?? "").split(";")[0];
  assert.ok(!/Turn on updates/.test(await (await go(e, "/setup", { cookie: me })).text()));
  assert.equal((await go(e, "/setup/updates", { cookie: me })).headers.get("location"), `${ORIGIN}/setup`);
});

// A VERSION A PERSON CAN READ (the owner, 2026-11-05: "should there be a
// version number?"): the day it was made, and a short code for a report.
test("a version is the day it was made, in words, with a seven-letter code; the author's own has none", () => {
  assert.equal(dayWords("2026-11-05"), "5 November 2026");
  assert.equal(dayWords("2026-01-31"), "31 January 2026");
  for (const bad of [null, "", "2026-13-01", "5 Nov", "2026-11-05T04:46:30Z"]) assert.equal(dayWords(bad), null, String(bad));
  assert.equal(versionCode("b8a5d8a3b387d3f85ea6812b75e90fe4425cd0c5"), "b8a5d8a");
  assert.equal(versionCode("b8a5d8a"), null, "only a whole commit");
  assert.equal(versionWords("b8a5d8a3b387d3f85ea6812b75e90fe4425cd0c5", "2026-11-05"), "the version of 5 November 2026 (code b8a5d8a)");
  assert.equal(versionWords("b8a5d8a3b387d3f85ea6812b75e90fe4425cd0c5", null), "version b8a5d8a", "a copy made before the day was stamped");
  assert.equal(versionWords(null, null), null);
  assert.equal(versionWords(), VERSION ? versionWords(VERSION) : null, "this repository's own: the author's house says none");
  // Its last line on the House rules page, only where there is one.
  const page = (version) => renderRules({ base: "/buttons/k", md: "# House rules\n", version });
  assert.match(page("This house runs the version of 5 November 2026 (code b8a5d8a)."), /<p class="unote rver">This house runs the version of 5 November 2026 \(code b8a5d8a\)\.<\/p>\s*<footer class="roomfoot"/);
  assert.ok(!page(null).includes(`class="unote rver"`));
});

test("the Updates step says both versions by their day, its code, and an updated house is not offered step 1", async () => {
  const OLD = "a".repeat(40);
  const e = makeEnv();
  e.SOURCE_REPO = SOURCE;
  e.UPDATE_REPO = "https://github.com/you/fmwax-house2";
  const inner = globalThis.fetch;
  let copy = { from: SHA_NEW, at: "2026-11-06T04:46:30.488Z", day: "2026-11-05" };
  globalThis.fetch = async (u, init) => (String(u).startsWith("https://raw.githubusercontent.com/") ? Response.json(copy) : inner(u, init));
  try {
    const t0 = Date.parse("2026-11-06T05:00:00Z");
    let up = await updateFacts(e, t0, { current: OLD, currentDay: "2026-10-26", updated: true });
    assert.equal(up.newer, true);
    assert.equal(up.currentWhen, "26 October 2026");
    assert.equal(up.latestWhen, "5 November 2026", "the day the copy was made where it was made, not UTC's 6 November");
    assert.equal(up.code, "aaaaaaa");
    assert.equal(up.on, true, "its workflow brought this version: updates are on, whatever the page saw");
    const html = renderSetup({ state: "updates", updates: up });
    assert.match(html, /A newer version is out, of 5 November 2026\. This house has the version of 26 October 2026\./);
    assert.match(html, /This version's code is <b>aaaaaaa<\/b>: say it when you report a problem\./);
    assert.match(html, /<details class="setkey"><summary>Turn updates on again<\/summary>/, "step 1 folded away");
    assert.ok(html.indexOf("Turn updates on, once.") > html.indexOf("Turn updates on again"), "only inside the fold");
    // Up to date, from a copy made before its day was stamped: the newest's day is its own.
    up = await updateFacts(e, t0 + 7200e3, { current: SHA_NEW, currentDay: null, updated: false });
    assert.match(renderSetup({ state: "updates", updates: up }), /This house has the latest version, of 5 November 2026\./);
    assert.equal(up.on, false, "not updated by its workflow, nor turned on here: step 1 is offered");
    // A public copy made before `day`: its `at`, as written.
    copy = { from: SHA_NEW, at: "2026-10-31T03:04:17.000Z" };
    up = await updateFacts(e, t0 + 4 * 3600e3, { current: OLD, currentDay: null, updated: false });
    assert.equal(up.latestWhen, "31 October 2026");
    assert.match(renderSetup({ state: "updates", updates: up }), /A newer version is out, of 31 October 2026\. This house has version aaaaaaa\./);
  } finally { globalThis.fetch = inner; }
});

// 2026-11-17, the owner: "is there a way to see what version we are running
// on the tv page... on the phone app and what version is on github?"
test("the version line: this house's own, stamped at the deploy or from the copy, then GitHub's", async () => {
  const HEAD = "e462000" + "1".repeat(33), COPY = "4a04154" + "2".repeat(33), NEWER = "c".repeat(40);
  const inner = globalThis.fetch;
  let copy = { from: COPY, day: "2026-11-17" };
  const asked = [];
  globalThis.fetch = async (u, init) => {
    if (String(u).startsWith("https://raw.githubusercontent.com/")) { asked.push(String(u)); return Response.json(copy); }
    return inner(u, init);
  };
  try {
    // The author's house: no version.js, the deploy's stamp, its public copy.
    const author = () => {
      const e = makeEnv();
      e.HOUSE_COMMIT = HEAD; e.HOUSE_COMMIT_DAY = "2026-11-17"; e.PUBLIC_COPY = "you/fmwax";
      e.HOUSE_AHEAD_OF = COPY; e.HOUSE_AHEAD = "3";
      return e;
    };
    const none = { current: null, currentDay: null };
    let e = author();
    assert.deepEqual(houseVersion(e, none), { sha: HEAD, day: "2026-11-17", stamped: true, changed: false });
    assert.equal(await versionLine(e, Date.now(), none),
      "This house runs the version of 17 November 2026 (code e462000). GitHub has the version of 17 November 2026 (code 4a04154), 3 changes behind.");
    assert.equal(asked[0], "https://raw.githubusercontent.com/you/fmwax/main/.fmwax-copy");
    // Kept an hour, under its own key: the next look asks GitHub nothing.
    await versionLine(e, Date.now(), none);
    assert.equal(asked.length, 1);
    // One change.
    e = author(); e.HOUSE_AHEAD = "1";
    assert.match(await versionLine(e, Date.now(), none), /\(code 4a04154\), 1 change behind\.$/);
    // No app change since the copy, or the copy made from this very commit: the same.
    e = author(); e.HOUSE_AHEAD = "0";
    assert.match(await versionLine(e, Date.now(), none), /GitHub has the same version\.$/);
    // A copy pushed after the deploy: the count is about another copy, so none is said.
    e = author(); e.HOUSE_AHEAD_OF = NEWER;
    assert.match(await versionLine(e, Date.now(), none), /GitHub has the version of 17 November 2026 \(code 4a04154\)\.$/);
    // Deployed with the app's changes not yet committed.
    e = author(); e.HOUSE_COMMIT = `${HEAD}+`;
    assert.match(await versionLine(e, Date.now(), none), /^This house runs the version of 17 November 2026 \(code e462000\), with changes not yet committed\. /);
    // GitHub out of reach: this house's own alone.
    e = author(); globalThis.fetch = async () => { throw new Error("offline"); };
    assert.equal(await versionLine(e, Date.now(), none), "This house runs the version of 17 November 2026 (code e462000).");
    globalThis.fetch = async (u, init) => (String(u).startsWith("https://raw.githubusercontent.com/") ? Response.json(copy) : inner(u, init));
    // Nothing stamped and no version.js: no line at all.
    assert.equal(await versionLine(makeEnv(), Date.now(), none), null);
    assert.equal(houseVersion({ HOUSE_COMMIT: "e462000" }, none), null, "only a whole commit");

    // A house made from the copy: version.js says its version, SOURCE_REPO its GitHub.
    const house = makeEnv(); house.SOURCE_REPO = SOURCE;
    const mine = { current: COPY, currentDay: "2026-11-17" };
    assert.equal(await versionLine(house, Date.now(), mine),
      "This house runs the version of 17 November 2026 (code 4a04154). GitHub has the same version.");
    copy = { from: NEWER, day: "2026-11-20" };
    const later = makeEnv(); later.SOURCE_REPO = SOURCE;
    assert.equal(await versionLine(later, Date.now(), mine),
      "This house runs the version of 17 November 2026 (code 4a04154). GitHub has a newer version: the version of 20 November 2026 (code ccccccc).");
  } finally { globalThis.fetch = inner; }
});

test("the version check: GitHub gets three seconds, and one that did not answer is not asked again for five minutes", async () => {
  const inner = globalThis.fetch, asked = [];
  globalThis.fetch = async (u, init) => { asked.push(init?.signal); throw new DOMException("timed out", "TimeoutError"); };
  try {
    const source = { slug: "someone/silent" }, T = Date.now(), e = makeEnv();
    assert.equal(await latestVersion(e, T, source), null);
    assert.ok(asked[0] instanceof AbortSignal, "the wait has an end");
    assert.equal(await latestVersion(e, T + 60_000, source), null);
    assert.equal(asked.length, 1);
    globalThis.fetch = async () => { asked.push(1); return Response.json({ from: "a".repeat(40), day: "2026-12-24" }); };
    assert.equal((await latestVersion(e, T + 301_000, source)).day, "2026-12-24");
    assert.equal(asked.length, 2);
  } finally { globalThis.fetch = inner; }
});
