// THE PHONE SIGNED IN BY A CODE ON THE OWNER'S SCREEN (the owner, 2026-12-08:
// "build the qr sign in"; claim.js phoneCode, settings.js ownerOp, the setup
// routes /setup/phone and /setup/in). The owner's page shows a QR code of
// /setup/in#<code>; the phone posts the code and is signed in. One code at a
// time, one browser, five minutes, and only its hash is kept.
import { test } from "node:test";
import assert from "node:assert/strict";

import worker from "../worker.js";
import { phoneCode, signOutOthers } from "../claim.js";
import { ownerOp, PHONE_CODE_MS } from "../settings.js";
import { makeEnv, makeHouseStore } from "./harness.js";

const KEY = "setup-key-0123456789abcdef";
const ORIGIN = "https://fmwax.test";
async function house() {
  const e = makeEnv();
  const store = await makeHouseStore();
  e.HOUSE = store.binding;
  e.SETUP_KEY = KEY;
  e.PROGRAM_LIBRARY_KEY = "pagekey12345";
  return { e, store };
}
function send(e, path, { method = "GET", form = null, cookie = null, origin = ORIGIN } = {}) {
  const headers = {};
  if (cookie) headers.cookie = cookie;
  if (origin && method === "POST") headers.origin = origin;
  return worker.fetch(new Request(`${ORIGIN}${path}`, { method, headers, body: form ? new URLSearchParams(form) : undefined }), e, null);
}
const cookieOf = (r) => (r.headers.get("set-cookie") ?? "").split(";")[0];
async function claimed() {
  const h = await house();
  const first = await send(h.e, "/setup/claim", { method: "POST", form: { key: KEY } });
  return { ...h, cookie: cookieOf(first) };
}
// A code as the owner's page would have it made, read here in the clear (the
// page only draws it).
const mint = async (e, cookie) => (await phoneCode(e, new Request(`${ORIGIN}/setup/phone`, { headers: { cookie } }))).code;
const ownerRow = (store) => JSON.parse(store.rows.get("owner"));

test("the owner's page: a button, then a code drawn once, its hash kept and nothing else", async () => {
  const { e, store, cookie } = await claimed();
  const stranger = await send(e, "/setup/phone");
  assert.equal(stranger.status, 303, "not the owner's browser: back to the sign-in");
  assert.equal(new URL(stranger.headers.get("location")).pathname, "/setup");
  const page = await (await send(e, "/setup/phone", { cookie })).text();
  assert.match(page, /Show a code for my phone/);
  assert.ok(!/<svg[^>]*aria-label="A code that signs/.test(page), "no code until it is asked for");
  assert.equal(ownerRow(store).phone, undefined);

  assert.equal((await send(e, "/setup/phone", { method: "POST", cookie, origin: "https://evil.test" })).status, 403);
  assert.equal((await send(e, "/setup/phone", { method: "POST" })).status, 303, "no sign-in, no code");
  assert.equal(ownerRow(store).phone, undefined);

  const made = await send(e, "/setup/phone", { method: "POST", cookie });
  assert.equal(made.status, 200);
  assert.equal(made.headers.get("cache-control"), "no-store");
  const html = await made.text();
  assert.match(html, /<svg[^>]*aria-label="A code that signs your phone in to this house"/);
  assert.match(html, /Good for five minutes, for one phone/);
  const kept = ownerRow(store).phone;
  assert.match(kept.hash, /^[0-9a-f]{64}$/);
  assert.ok(kept.exp > Date.now() + PHONE_CODE_MS - 5000 && kept.exp <= Date.now() + PHONE_CODE_MS);
  assert.ok(!html.includes(String(kept.exp)), "no time of the house's for the computer's clock to misread");
  assert.ok(!html.includes(kept.hash), "the page draws the code; the hash is the house's");
  assert.match(html, /data-watch="\{&quot;phone&quot;:0\}" data-go="\/setup\/phone\?done=1"/, "the page watches for the phone to come in");
  assert.match(html, new RegExp(`data-left="${PHONE_CODE_MS}"`), "how long it lasts, by the house's clock");
  // The other way stays, on this page: the address and the recovery code.
  assert.match(html, /sign in with your\s+recovery code/);
  assert.ok(html.includes(`${ORIGIN}/setup`));
});

test("the phone: one tap signs it in, it lands on the two things left, and the code is spent", async () => {
  const { e, store, cookie } = await claimed();
  const code = await mint(e, cookie);
  assert.match(code, /^[A-Za-z0-9_-]{22}$/);

  const landing = await send(e, "/setup/in");
  assert.equal(landing.status, 200);
  const form = await landing.text();
  assert.match(form, /<form class="setform" method="post" action="\/setup\/in">/);
  assert.match(form, /Sign in on this phone/);

  const inn = await send(e, "/setup/in", { method: "POST", form: { code } });
  assert.equal(inn.status, 303);
  assert.equal(inn.headers.get("location"), "/setup/phone?signed=1");
  const phone = cookieOf(inn);
  assert.ok(phone && phone !== cookie, "a sign-in of its own");
  const there = await (await send(e, "/setup/phone?signed=1", { cookie: phone })).text();
  assert.match(there, /This phone is signed in/);
  assert.match(there, /<a class="sgo" href="\/buttons\/pagekey12345\/wiim">Open the house<\/a>/);
  // A tablet is offered the tablet look (tablet.js; the owner, 2026-12-20).
  assert.match(there, /<a href="\/buttons\/pagekey12345\/tablet">Open the tablet look<\/a>/);
  assert.match(there, /Add to Home\s+Screen/);
  // Both browsers are the owner's now.
  for (const c of [cookie, phone]) assert.match(await (await send(e, "/setup", { cookie: c })).text(), /Every step ticks itself/);
  const o = ownerRow(store);
  assert.equal(o.tokens.length, 2);
  assert.equal(o.phone, undefined, "spent");
  assert.ok(o.phone_at > 0);

  const again = await send(e, "/setup/in", { method: "POST", form: { code } });
  assert.equal(again.status, 403, "a photo of the code is no use afterwards");
  assert.equal(again.headers.get("set-cookie"), null);
  assert.match(await again.text(), /has been used, or a newer one replaced it/);
  assert.equal(ownerRow(store).tokens.length, 2);
});

test("a wrong code signs nobody in and leaves the waiting code good; a post from elsewhere is refused", async () => {
  const { e, store, cookie } = await claimed();
  const code = await mint(e, cookie);
  for (const bad of ["", "short", "A".repeat(22), `${code}x`]) {
    const r = await send(e, "/setup/in", { method: "POST", form: { code: bad } });
    assert.equal(r.status, 403, JSON.stringify(bad));
    assert.equal(r.headers.get("set-cookie"), null);
  }
  assert.ok(ownerRow(store).phone, "a guess does not spend the owner's code");
  assert.equal((await send(e, "/setup/in", { method: "POST", form: { code }, origin: "https://evil.test" })).status, 403);
  assert.equal((await send(e, "/setup/in", { method: "POST", form: { code }, origin: null })).status, 403);
  assert.equal((await send(e, "/setup/in", { method: "POST", form: { code } })).status, 303);
});

test("five minutes: a code past its time is refused and gone; a new code replaces the one before", async () => {
  const { e, store, cookie } = await claimed();
  const old = await mint(e, cookie);
  const o = ownerRow(store);
  o.phone.exp = Date.now() - 1000;
  store.rows.set("owner", JSON.stringify(o));
  const late = await send(e, "/setup/in", { method: "POST", form: { code: old } });
  assert.equal(late.status, 403);
  assert.equal(late.headers.get("set-cookie"), null);
  assert.match(await late.text(), /more than five minutes old/);
  assert.equal(ownerRow(store).phone, undefined, "spent by its try");
  assert.equal(ownerRow(store).tokens.length, 1);

  const a = await mint(e, cookie), b = await mint(e, cookie);
  assert.notEqual(a, b);
  assert.equal((await send(e, "/setup/in", { method: "POST", form: { code: a } })).status, 403, "only the newest waits");
  assert.equal((await send(e, "/setup/in", { method: "POST", form: { code: b } })).status, 303);
});

test("signing the other browsers out takes a waiting code with them", async () => {
  const { e, store, cookie } = await claimed();
  const code = await mint(e, cookie);
  assert.equal((await signOutOthers(e, new Request(`${ORIGIN}/setup`, { headers: { cookie } }))).ok, true);
  assert.equal(ownerRow(store).phone, undefined);
  assert.equal((await send(e, "/setup/in", { method: "POST", form: { code } })).status, 403);
});

test("the owner's page sees the phone come in: the fact it watches moves", async () => {
  const { e, cookie } = await claimed();
  const fact = async () => (await (await send(e, "/setup/status?w=phone", { cookie })).json()).phone;
  assert.equal(await fact(), 0);
  const code = await mint(e, cookie);
  assert.equal(await fact(), 0, "a code made is not a phone in");
  await send(e, "/setup/in", { method: "POST", form: { code } });
  assert.ok((await fact()) > 0);
  const done = await (await send(e, "/setup/phone?done=1", { cookie })).text();
  assert.match(done, /Your phone is signed in/);
  assert.match(done, /Show a code for another phone/);
});

test("a house nobody has claimed: no code, no phone door", async () => {
  const { e } = await house();
  for (const p of ["/setup/phone", "/setup/in"]) {
    const r = await send(e, p);
    assert.equal(r.status, 303);
    assert.equal(new URL(r.headers.get("location")).pathname, "/setup");
  }
  const sql = { exec: () => ({ toArray: () => [] }) };
  assert.deepEqual(ownerOp(sql, { op: "phone-in", token: "a".repeat(64), code: "b".repeat(64) }), { ok: false, code: "unclaimed" });
  assert.deepEqual(ownerOp(sql, { op: "phone-code", token: "a".repeat(64), code: "b".repeat(64) }), { ok: false, code: "not-owner" });
});

test("the code a QR reader gets is the phone's page with the code in its fragment", async () => {
  // The fragment is never sent by a browser, so the code is in no request
  // line: the route that draws it builds /setup/in#<code>, and the phone's
  // page reads the fragment itself.
  const { e } = await claimed();
  const page = await (await send(e, "/setup/in")).text();
  assert.match(page, /location\.hash\.slice\(1\)/);
  assert.match(page, /No code came with this address/);
  const src = await (await import("node:fs/promises")).readFile(new URL("../routes.js", import.meta.url), "utf8");
  assert.match(src, /qrSvg\(`\$\{url\.origin\}\/setup\/in#\$\{made\.code\}`/);
  assert.ok(!/setup\/in\?code=/.test(src), "never as a query, which would be logged");
});

// THE REVIEW'S POINTS (2026-12-08, a second reader before the commit).
test("only a browser still on the owner's list has a code made: one signed out since gets none", async () => {
  const { e, store, cookie } = await claimed();
  const inn = await send(e, "/setup/in", { method: "POST", form: { code: await mint(e, cookie) } });
  const phone = cookieOf(inn);
  assert.equal((await signOutOthers(e, new Request(`${ORIGIN}/setup`, { headers: { cookie } }))).signed_out, 1);
  const r = await send(e, "/setup/phone", { method: "POST", cookie: phone });
  assert.equal(r.status, 303, "a well-formed cookie the house no longer knows");
  assert.equal(ownerRow(store).phone, undefined);
  assert.equal((await phoneCode(e, new Request(`${ORIGIN}/setup/phone`, { headers: { cookie: phone } }))).ok, false);
});

test("a try that fails is no phone in: the time the owner's page watches does not move", async () => {
  const { e, store, cookie } = await claimed();
  const code = await mint(e, cookie);
  await send(e, "/setup/in", { method: "POST", form: { code: "A".repeat(22) } });
  assert.equal(ownerRow(store).phone_at, undefined, "a wrong code");
  const o = ownerRow(store);
  o.phone.exp = Date.now() - 1;
  store.rows.set("owner", JSON.stringify(o));
  assert.equal((await send(e, "/setup/in", { method: "POST", form: { code } })).status, 403);
  assert.equal(ownerRow(store).phone_at, undefined, "a late one");
  assert.equal((await (await send(e, "/setup/status?w=phone", { cookie })).json()).phone, 0);
});

test("eight sign-ins at most, and the browser that shows the code is never the one pushed out", async () => {
  const { e, store, cookie } = await claimed();
  // The same phone scanning again and again leaves a sign-in behind each time.
  for (let i = 0; i < 10; i++) {
    const r = await send(e, "/setup/in", { method: "POST", form: { code: await mint(e, cookie) } });
    assert.equal(r.status, 303, `phone ${i + 1}`);
    assert.match(await (await send(e, "/setup", { cookie })).text(), /Every step ticks itself/, `the computer is still in after phone ${i + 1}`);
    assert.match(await (await send(e, "/setup", { cookie: cookieOf(r) })).text(), /Every step ticks itself/);
  }
  assert.equal(ownerRow(store).tokens.length, 8);
  assert.equal((await (await send(e, "/setup/status?w=phone", { cookie })).json()).phone > 0, true, "and its waiting page still gets its answer");
});

test("a code met by a house with no owner does not become a setup key: the way back drops the fragment", async () => {
  const { e } = await house();
  const r = await send(e, "/setup/in");
  assert.equal(r.status, 303);
  assert.equal(r.headers.get("location"), `${ORIGIN}/setup#`, "an empty fragment of the house's own, so the browser carries none over");
});
