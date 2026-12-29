// BACKUP AND REPAIR (MC-31, 2026-10-17): the owner's backup file, putting it
// back on this house or a newly claimed one, and the check of the house.
import { test } from "node:test";
import assert from "node:assert/strict";

import worker from "../worker.js";
import { readBackup } from "../backup.js";
import { nameDevice, rememberDeviceLabel } from "../services.js";
import { choosePageSetting, withSettings } from "../settings.js";
import { endlessJson } from "../endless.js";
import { makeEnv, makeHouseStore, installFetch } from "./harness.js";

const KEY = "setup-key-0123456789abcdef";
const ORIGIN = "https://fmwax.test";
async function blank() {
  const e = makeEnv();
  e.HOUSE = (await makeHouseStore()).binding;
  e.SETUP_KEY = KEY;
  e.HOUSE_TZ = "America/Los_Angeles";
  e.ROOM_DEVICES = JSON.stringify(["Pro Plus", "Ultra"]);
  for (const n of ["MCP_SECRET", "AGENT_SECRET", "PROGRAM_LIBRARY_KEY", "HELPER_SECRET"]) delete e[n];
  return e;
}
const go = (e, path, { method = "GET", form = null, cookie = null, body = null } = {}) => worker.fetch(new Request(`${ORIGIN}${path}`, {
  method, redirect: "manual", headers: { ...(cookie ? { cookie } : {}), ...(method === "POST" ? { origin: ORIGIN } : {}) },
  body: body ?? (form ? new URLSearchParams(form) : undefined) }), e, null);
async function claim(e) {
  return ((await go(e, "/setup/claim", { method: "POST", form: { key: KEY } })).headers.get("set-cookie") ?? "").split(";")[0];
}
const upload = (text) => { const fd = new FormData(); fd.append("file", new File([text], "house-backup.json", { type: "application/json" })); return fd; };

test("only the owner gets the backup, the restore page and the check", async () => {
  const e = await blank();
  await claim(e);
  for (const p of ["/setup/backup", "/setup/restore", "/setup/check"]) assert.equal((await go(e, p)).status, 303, p);
  assert.equal((await go(e, "/setup/restore", { method: "POST", body: upload("{}") })).status, 303);
});

test("a backup holds the page's choices and the house's own keys, and goes back onto a new house", async () => {
  const e = await blank();
  const me = await claim(e);
  await go(e, "/setup/speaker", { method: "POST", form: { speaker: "Ultra" }, cookie: me });
  await go(e, "/setup/spotify-app", { method: "POST", form: { client_id: "0123456789abcdef0123456789abcdef" }, cookie: me });
  const r = await go(e, "/setup/backup", { cookie: me });
  assert.match(r.headers.get("content-disposition"), /attachment; filename="house-backup-\d{4}-\d\d-\d\d\.json"/);
  const file = await r.text();
  const b = JSON.parse(file);
  assert.equal(b.kind, "fmwax-house-backup");
  assert.equal(b.page.DEFAULT_DEVICE, "Ultra");
  assert.equal(b.keys.SPOTIFY_CLIENT_ID, "0123456789abcdef0123456789abcdef");
  assert.ok(b.keys.MCP_SECRET && b.keys.PROGRAM_LIBRARY_KEY);

  // A new house, claimed, gets the old one back: the same connector key.
  const fresh = await blank();
  const me2 = await claim(fresh);
  const put = await go(fresh, "/setup/restore", { method: "POST", body: upload(file), cookie: me2 });
  assert.equal(put.headers.get("location"), "/setup?saved=restore");
  const list = await (await go(fresh, "/setup?saved=restore", { cookie: me2 })).text();
  assert.match(list, /The backup is back/);
  assert.match(list, /Ultra is the default/);
  assert.ok(list.includes(`/mcp/${b.keys.MCP_SECRET}`), "the connector's address is the old one");
  assert.deepEqual(b.speakers, {}, "no speaker was named on this house");
  assert.match(list, /Every step ticks itself/, "the restoring browser is still the owner");
});

test("a file that is not a backup, or names settings the house does not have, changes nothing", async () => {
  assert.match(readBackup("not json").why, /not a house backup/);
  assert.match(readBackup(JSON.stringify({ kind: "something-else", version: 1 })).why, /not a house backup made by this app/);
  assert.match(readBackup(JSON.stringify({ kind: "fmwax-house-backup", version: 1, page: { PLAYLIST_ALIASES: "{}" } })).why, /settings this house does not have/);
  assert.match(readBackup(JSON.stringify({ kind: "fmwax-house-backup", version: 1, keys: { MCP_SECRET: "short" } })).why, /not the shape/);
  // Each value read as the house reads it, and no two keys alike (Codex, 2026-10-17).
  const file = (o) => JSON.stringify({ kind: "fmwax-house-backup", version: 1, ...o });
  assert.match(readBackup(file({ page: { BUTTONS: "x" } })).why, /BUTTONS is not a value this house can use/);
  assert.match(readBackup(file({ page: { HOUSE_TZ: "Mars/Olympus" } })).why, /HOUSE_TZ is not a value/);
  assert.match(readBackup(file({ page: { REQUESTS_ENABLED: "yes" } })).why, /REQUESTS_ENABLED is not a value/);
  const same = "abcdefghijklmnopqrstuvwx";
  assert.match(readBackup(file({ keys: { MCP_SECRET: same, PROGRAM_LIBRARY_KEY: same } })).why, /Two of the backup's keys are the same/);
  assert.match(readBackup(file({ speakers: { "../x": "Ultra" } })).why, /speaker names are not readable/);
  assert.ok(readBackup(file({ page: { HOUSE_TZ: "Europe/Amsterdam", ROOM_DEVICES: '["Ultra"]', REQUESTS_ENABLED: "true" },
    speakers: { "5cf5aaaa0000bbbb": "Pro Plus" } })).ok);
  const e = await blank();
  const me = await claim(e);
  const bad = await go(e, "/setup/restore", { method: "POST", body: upload("{\"kind\":\"x\"}"), cookie: me });
  assert.equal(bad.status, 400);
  assert.match(await bad.text(), /not a house backup/);
});

test("the check asks each part now and says what to do", async () => {
  const f = installFetch();
  try {
    const e = await blank();
    const me = await claim(e);
    const html = await (await go(e, "/setup/check", { cookie: me })).text();
    for (const part of ["The house(&#39;|')s storage", "The request ledger", "The key-value stores", "Spotify", "Claude or ChatGPT"]) {
      assert.match(html, new RegExp(part));
    }
    assert.match(html, /It has never called: connect Claude or ChatGPT/);
    assert.doesNotMatch(html, /The home helper/, "a helper that never ran is not missed");
  } finally { f.restore(); }
});

// THE PRACTICE INSTALL (2026-10-19): the check looked only for a Claude
// routine, so a ChatGPT curator was never checked.
test("the check looks at a ChatGPT curator too: never checked in, nobody listening, and well", async () => {
  const f = installFetch();
  try {
    const e = await blank();
    const me = await claim(e);
    e.AGENT_SECRET = "agent-secret-agent-secret-agent-1";
    e.CURATOR = "chatgpt";
    const check = async () => (await go(e, "/setup/check", { cookie: me })).text();
    assert.match(await check(), /It has never checked in: look at its Work chat at chatgpt\.com/);
    await e.PROGRAMS.put("curator:seen", JSON.stringify({ at: Date.now() }));
    assert.match(await check(), /No Work chat is listening for the house(&#39;|')s work/);
    await e.PROGRAMS.put("events:subs", JSON.stringify([{ id: "sub_1", name: "house.work", url: "https://x.test/cb",
      secret: "whsec_x", refreshBefore: new Date(Date.now() + 86400e3).toISOString() }]));
    assert.match(await check(), /Checked in within the hour/);
  } finally { f.restore(); }
});

test("a speaker named on the page travels in the backup (a WiiM that shows Spotify only a code)", async () => {
  const e = await blank();
  const me = await claim(e);
  await nameDevice(e, "5cf5aaaa0000bbbb1111", "Pro Plus");
  const file = await (await go(e, "/setup/backup", { cookie: me })).text();
  assert.deepEqual(JSON.parse(file).speakers, { "5cf5aaaa0000bbbb1111": "Pro Plus" });
  const fresh = await blank();
  const me2 = await claim(fresh);
  await go(fresh, "/setup/restore", { method: "POST", body: upload(file), cookie: me2 });
  assert.equal(await fresh.PROGRAMS.get("device-label:5cf5aaaa0000bbbb1111"), "Pro Plus");
  assert.equal(await fresh.PROGRAMS.get("device:pro plus"), "5cf5aaaa0000bbbb1111");
});

test("a backup this house makes is one it takes back: the last DJ preset gone, a long speaker name, sixty of them", async () => {
  const e = await blank();
  const me = await claim(e);
  const base = { mode: "live", dailyRuns: 12 };
  await choosePageSetting(e, "ENDLESS", endlessJson(base, []));
  const long = "The Kitchen Speaker Over By The Window And The Door"; // 51, as Spotify may name one
  await rememberDeviceLabel(e, "5cf5aaaa0000bbbb", long);
  const file = await (await go(e, "/setup/backup", { cookie: me })).text();
  assert.equal(JSON.parse(file).speakers["5cf5aaaa0000bbbb"], long);
  assert.equal(readBackup(file).why, undefined);
  const fresh = await blank();
  const put = await go(fresh, "/setup/restore", { method: "POST", body: upload(file), cookie: await claim(fresh) });
  assert.equal(put.headers.get("location"), "/setup?saved=restore");
  assert.equal(await fresh.PROGRAMS.get("device-label:5cf5aaaa0000bbbb"), long);
  for (let i = 0; i < 60; i++) await e.PROGRAMS.put(`device-label:${String(i).padStart(16, "0")}`, `Speaker ${i}`);
  assert.equal(readBackup(await (await go(e, "/setup/backup", { cookie: me })).text()).why, undefined);
});

test("a restore keeps the settings it replaced, and the owner can put them back, keys left alone", async () => {
  const e = await blank();
  const me = await claim(e);
  const dev = async () => (await withSettings(e, null)).__page.DEFAULT_DEVICE;
  assert.doesNotMatch(await (await go(e, "/setup/restore", { cookie: me })).text(), /Undo the last restore/);
  await choosePageSetting(e, "DEFAULT_DEVICE", "Ultra");
  const file = JSON.stringify({ kind: "fmwax-house-backup", version: 1, page: { DEFAULT_DEVICE: "Pro Plus" }, keys: { MCP_SECRET: "restored-key-0123456789" } });
  for (let i = 0; i < 2; i++) await go(e, "/setup/restore", { method: "POST", body: upload(file), cookie: me });
  assert.equal(await dev(), "Pro Plus");
  assert.match(await (await go(e, "/setup/restore", { cookie: me })).text(), /Undo the last restore/);
  const undo = (cookie) => go(e, "/setup/restore", { method: "POST", form: { do: "undo" }, cookie });
  await undo(null);
  assert.equal(await dev(), "Pro Plus", "the owner's only");
  assert.equal((await undo(me)).headers.get("location"), "/setup?saved=before");
  assert.equal(await dev(), "Ultra", "the same file sent twice did not bury the copy");
  assert.equal((await withSettings(e, null)).MCP_SECRET, "restored-key-0123456789");
  await undo(me);
  assert.equal(await dev(), "Pro Plus", "and undone again");
});

test("a setup form and the pairing door stop reading a body that is too large; a full-size backup still goes back", async () => {
  const e = await blank();
  const me = await claim(e);
  // Forty megabytes offered a megabyte at a time, with no length said first.
  const send = async (path, type) => {
    let read = 0;
    const body = new ReadableStream({ pull(c) { if (read >= 40) c.close(); else { read += 1; c.enqueue(new Uint8Array(1 << 20).fill(97)); } } });
    const r = await worker.fetch(new Request(`${ORIGIN}${path}`, { method: "POST", redirect: "manual", duplex: "half", body,
      headers: { origin: ORIGIN, "content-type": type } }), e, null);
    return { status: r.status, read };
  };
  for (const [path, type, status] of [["/setup/in", "application/x-www-form-urlencoded", 413], ["/setup/keys", "application/x-www-form-urlencoded", 413],
    ["/setup/restore", "multipart/form-data; boundary=x", 303], ["/helper/pair", "application/json", 403]]) {
    const got = await send(path, type);
    assert.equal(got.status, status, path);
    assert.ok(got.read < 5, `${path} read ${got.read} MB`);
  }
  // Close to the file's own 64 KB, with letters that are not plain ones.
  const file = JSON.stringify({ kind: "fmwax-house-backup", version: 1, page: { DEFAULT_DEVICE: "Kék szoba" }, pad: "é".repeat(32000) });
  assert.equal((await go(e, "/setup/restore", { method: "POST", body: upload(file), cookie: me })).headers.get("location"), "/setup?saved=restore");
  assert.equal((await withSettings(e, null)).DEFAULT_DEVICE, "Kék szoba");
  const big = await go(e, "/setup/restore", { method: "POST", body: upload("x".repeat(200_000)), cookie: me });
  assert.match(await big.text(), /a small \.json file/);
});
