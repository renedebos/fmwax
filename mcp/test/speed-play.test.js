// A PRESS IS MUSIC SOONER (2026-12-24): what stands in front of Play is the
// device list and shuffle, nothing else. Repeat goes out once Play is taken,
// the speaker's name is remembered on waitUntil, and the ledger is asked to
// forget the kept answer once, not three times. The order is what these hold.
import { test } from "node:test";
import assert from "node:assert/strict";

import { startAlbumOnDevice, startPlaylistOnDevice, startUrisOnDevice } from "../playback.js";
import { makeEnv, installFetch, PID } from "./harness.js";

const ALBUM = "spotify:album:4aawyAB9vmqN3uQ7FjRGTy";
const URI = "spotify:track:aaa";

// Spotify's player, every call and every ledger and store step in one list.
// `refuse`: a path answered with a status.
function house({ refuse = {}, slowStore = false } = {}) {
  const f = installFetch();
  const inner = globalThis.fetch;
  const log = [];
  const now = { shuffle: true, repeat: "track", context: null, playing: false };
  globalThis.fetch = async (u, init = {}) => {
    const url = new URL(String(u)), m = init.method ?? "GET";
    const path = url.pathname.replace(/^\/v1/, "");
    if (url.hostname !== "api.spotify.com" || !path.startsWith("/me/player")) return inner(u, init);
    log.push(`${m} ${path}`);
    const status = refuse[`${m} ${path}`];
    if (status) return new Response(JSON.stringify({ error: { status, message: "no" } }), { status });
    if (path === "/me/player/devices") return Response.json({ devices: [{ id: "d-ul", name: "Ultra" }, { id: "d-pro", name: "Pro Plus" }] });
    if (m === "PUT") assert.equal(url.searchParams.get("device_id") ?? "d-pro", "d-pro", "never another speaker");
    if (path === "/me/player/shuffle") { now.shuffle = false; return new Response(null, { status: 204 }); }
    if (path === "/me/player/repeat") { now.repeat = "off"; return new Response(null, { status: 204 }); }
    if (path === "/me/player/play") {
      now.shuffleAtPlay = now.shuffle; now.playing = true;
      now.context = JSON.parse(init.body).context_uri ?? null;
      return new Response(null, { status: 204 });
    }
    if (path === "/me/player" && m === "GET") {
      return Response.json({ is_playing: now.playing, device: { id: "d-pro", name: "Pro Plus" },
        context: now.context ? { uri: now.context } : null, shuffle_state: now.shuffle, repeat_state: now.repeat,
        item: { id: "aaa", uri: URI, name: "A", type: "track", duration_ms: 1000, artists: [{ name: "X" }] } });
    }
    return new Response(null, { status: 204 });
  };
  const e = makeEnv();
  const held = [];
  e.__after = (p) => held.push(p);
  e.__playWakeWaitsMs = [0, 0];
  const get = e.STATION.get.bind(e.STATION);
  e.STATION.get = (id) => { const s = get(id); return { fetch: (u, i) => { const op = JSON.parse(i.body).op; if (op === "player-forget") log.push(op); return s.fetch(u, i); } }; };
  let open = () => {};
  if (slowStore) {
    const gate = new Promise((r) => { open = r; });
    const real = e.PROGRAMS.get.bind(e.PROGRAMS);
    e.PROGRAMS.get = async (k, o) => { if (String(k).startsWith("device:")) await gate; return real(k, o); };
  }
  return { e, log, now, held, open, restore: () => { globalThis.fetch = inner; f.restore(); } };
}
const DOORS = {
  playlist: (e) => startPlaylistOnDevice(e, { id: PID, name: "Set", catalog: "spotify" }, "Pro Plus", { remaining: 20 }),
  tracks: (e) => startUrisOnDevice(e, [URI], "Pro Plus", { remaining: 20 }),
  album: (e) => startAlbumOnDevice(e, { uri: ALBUM }, "Pro Plus", { remaining: 20 }),
};

for (const [name, start] of Object.entries(DOORS)) {
  test(`${name}: devices, shuffle off, PLAY, repeat off, then the read-back; five Spotify calls as before`, async () => {
    const h = house();
    try {
      await start(h.e);
      assert.deepEqual(h.log, ["GET /me/player/devices", "PUT /me/player/shuffle", "PUT /me/player/play", "player-forget",
        "PUT /me/player/repeat", "player-forget", "GET /me/player"]);
      assert.equal(h.now.shuffleAtPlay, false, "shuffle was off when the set started");
    } finally { h.restore(); }
  });
}

test("a store that does not answer holds back neither Play nor the answer; the name is still remembered on waitUntil", async () => {
  const h = house({ slowStore: true });
  try {
    const out = await Promise.race([DOORS.tracks(h.e), new Promise((_, no) => setTimeout(() => no(new Error("held up by the store")), 5000))]);
    assert.equal(out.warning, undefined);
    assert.ok(h.held.length > 0, "held on waitUntil");
    h.open();
    await Promise.all(h.held);
    assert.equal(await h.e.PROGRAMS.get("device:pro plus"), "d-pro");
    assert.equal(await h.e.PROGRAMS.get("device-name:d-pro"), "Pro Plus");
  } finally { h.restore(); }
});

test("a store that fails while the name is remembered harms nothing and leaves no unhandled failure", async () => {
  const h = house();
  try {
    h.e.PROGRAMS.get = async () => { throw new Error("KV is down"); };
    const out = await DOORS.playlist(h.e);
    assert.equal(out.preset_safe, true);
    await Promise.all(h.held);
  } finally { h.restore(); }
});

test("repeat refused after Play: the music plays, and the owner is told repeat-one is still on, as before", async () => {
  for (const name of ["playlist", "tracks"]) {
    const h = house({ refuse: { "PUT /me/player/repeat": 403 } });
    try {
      const out = await DOORS[name](h.e);
      assert.equal(out.playing, true);
      assert.match(out.repeat_warning, /Repeat-one is still on/, name);
      assert.ok(h.log.indexOf("PUT /me/player/repeat") < h.log.lastIndexOf("GET /me/player"), "read back after it was tried");
    } finally { h.restore(); }
  }
});

test("repeat slow to answer: the read-back waits for it, so a cleared repeat is not reported as stuck", async () => {
  const h = house();
  const inner = globalThis.fetch;
  let answered = 0, read = 0;
  globalThis.fetch = async (u, init = {}) => {
    const p = new URL(String(u)).pathname;
    if (p.endsWith("/player/repeat")) { await new Promise((r) => setTimeout(r, 1500)); const r = await inner(u, init); answered = Date.now(); return r; }
    if (p.endsWith("/me/player") && (init.method ?? "GET") === "GET") read = Date.now();
    return inner(u, init);
  };
  try {
    const out = await DOORS.tracks(h.e);
    assert.equal(out.repeat_warning, undefined);
    assert.ok(read - answered >= 700, `read ${read - answered} ms after repeat was answered`);
  } finally { globalThis.fetch = inner; h.restore(); }
});

test("a Play that fails sends no repeat, and the kept answer is forgotten, since shuffle had changed the player", async () => {
  const h = house({ refuse: { "PUT /me/player/play": 403 } });
  try {
    await assert.rejects(DOORS.tracks(h.e), /403/);
    assert.deepEqual(h.log, ["GET /me/player/devices", "PUT /me/player/shuffle", "PUT /me/player/play", "player-forget"]);
  } finally { h.restore(); }
});

// Spotify's own word on repeat can trail the command by more than the wait.
// `truth`: what each read of the player says of repeat, the last one staying.
async function readBack(name, truth, budget = 20) {
  const h = house();
  const inner = globalThis.fetch;
  const at = [];
  globalThis.fetch = async (u, init = {}) => {
    const res = await inner(u, init);
    if (!new URL(String(u)).pathname.endsWith("/v1/me/player") || (init.method ?? "GET") !== "GET") return res;
    at.push(Date.now());
    const say = truth[Math.min(at.length, truth.length) - 1];
    if (say === "down") return new Response("{}", { status: 500 });
    return Response.json({ ...(await res.json()), repeat_state: say });
  };
  try {
    const out = await (name === "playlist"
      ? startPlaylistOnDevice(h.e, { id: PID, name: "Set", catalog: "spotify" }, "Pro Plus", { remaining: budget })
      : startUrisOnDevice(h.e, [URI], "Pro Plus", { remaining: budget }));
    return { out, at };
  } finally { globalThis.fetch = inner; h.restore(); }
}
for (const name of ["playlist", "tracks"]) {
  test(`${name}: a read-back that still says repeat-one is asked once more, a second later, before anyone is warned`, async () => {
    const late = await readBack(name, ["track", "off"]);
    assert.equal(late.out.repeat_warning, undefined);
    assert.equal(late.out.repeat, "off");
    assert.equal(late.at.length, 2);
    assert.ok(late.at[1] - late.at[0] >= 950, `${late.at[1] - late.at[0]} ms`);
    const stuck = await readBack(name, ["track"]);
    assert.match(stuck.out.repeat_warning, /Repeat-one is still on/);
    assert.equal(stuck.at.length, 2, "once more, not again and again");
    assert.equal((await readBack(name, ["off"])).at.length, 1, "no extra call when repeat is off");
    const down = await readBack(name, ["track", "down"]);
    assert.equal(down.out.playing, true, "a second read that fails takes nothing away");
    assert.match(down.out.repeat_warning, /Repeat-one is still on/);
    // Devices, shuffle, Play, repeat and the read-back: five, and nothing left.
    const spent = await readBack(name, ["track", "off"], 5);
    assert.equal(spent.at.length, 1, "never past the budget");
    assert.match(spent.out.repeat_warning, /Repeat-one is still on/);
  });
}

test("a start at a noted place turns repeat off before Play: the song may end before a later one lands", async () => {
  const from = { uri: URI, positionMs: 170_000 };
  const SOUND = {
    playlist: (e, at) => startPlaylistOnDevice(e, { id: PID, name: "Set", catalog: "spotify" }, "Pro Plus", { remaining: 20 }, at),
    tracks: (e, at) => startUrisOnDevice(e, [URI], "Pro Plus", { remaining: 20 }, { positionMs: at.positionMs }),
    album: (e, at) => startAlbumOnDevice(e, { uri: ALBUM }, "Pro Plus", { remaining: 20 }, { ...at, uri: "spotify:track:4RcpHyy4rL1RrB89Di3HrJ" }),
  };
  for (const [name, start] of Object.entries(SOUND)) {
    let h = house();
    try {
      await start(h.e, from);
      assert.deepEqual(h.log, ["GET /me/player/devices", "PUT /me/player/shuffle", "PUT /me/player/repeat", "PUT /me/player/play",
        "player-forget", "GET /me/player"], name);
    } finally { h.restore(); }
    // From a song's very start there is a whole song to turn it off in.
    h = house();
    try {
      await start(h.e, { ...from, positionMs: 0 });
      assert.ok(h.log.indexOf("PUT /me/player/play") < h.log.indexOf("PUT /me/player/repeat"), name);
    } finally { h.restore(); }
  }
});
