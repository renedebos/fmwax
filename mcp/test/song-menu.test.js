// THE SONG'S MENU (the owner, 2026-12-13: a good song from New Arrivals,
// "go to the whole album and/or artist"; then "Yes to A and the tv more
// button"). One "…" button in the phone's panel opens a list of where the
// song leads: About this song, Play the album, the album and the artist in
// Spotify, the DJ's page, the playlist. On the TV one More button opens the
// same list as a screen, without the Spotify pages. The answer the bar reads
// carries Spotify's own album and first artist for the song, from the one
// player read it already makes; Play the album goes through the bar's door.

import { test } from "node:test";
import assert from "node:assert/strict";

import realWorker from "../worker.js";
import { roomPlaying } from "../now.js";
import { albumOn, playAgainOn } from "../transport.js";
import { PAUSE_NOTE_KEY, pausedFor } from "../now.js";
import { programsKV } from "../services.js";
import { tvBand, renderTv } from "../tv.js";
import { makeEnv, installFetch, buttons, withSheet } from "./harness.js";
const worker = withSheet(realWorker);

const KEY = "abcdefabcdefabcdefabcdef";
const ALBUM = "spotify:album:4RcpHyy4rL1RrB89Di3HrJ";
const ARTIST = "spotify:artist:4ab2tQaaTr2TnairelOwvO";
const PRO = { name: "Pro Plus", slug: "pro-plus", wiim: true };
const st = (item = {}) => ({
  is_playing: true, progress_ms: 10_000, device: { name: "Pro Plus", id: "d-pro" }, context: null, readAt: 1_000,
  item: { name: "Brokedown Luck", uri: "spotify:track:x", duration_ms: 200_000,
    artists: [{ name: "Nicole Atkins", uri: ARTIST }, { name: "A Guest", uri: "spotify:artist:0000000000000000000000" }],
    album: { name: "Drama", uri: ALBUM, total_tracks: 11, images: [] }, ...item },
});

test("the answer carries Spotify's own album and first artist for the song; an id that is not one is left out", () => {
  const p = roomPlaying(st());
  assert.equal(p.albumUri, ALBUM);
  assert.equal(p.albumN, 11, "how many songs the album has: a single has no album to go to");
  assert.equal(p.artistUri, ARTIST, "the first artist named");
  assert.equal(p.artistName, "Nicole Atkins");
  // A local file, a podcast, an answer from before: no ids, and no rows.
  const none = roomPlaying(st({ album: { name: "Drama", images: [] }, artists: [{ name: "Nicole Atkins" }] }));
  assert.ok(!("albumUri" in none) && !("artistUri" in none));
  const odd = roomPlaying(st({ album: { name: "x", uri: "spotify:album:../../etc", images: [] }, artists: [{ name: "y", uri: "javascript:alert(1)" }] }));
  assert.ok(!("albumUri" in odd) && !("artistUri" in odd), "only Spotify's own 22-letter ids pass");
});

test("the phone's panel: one “…” beside the speaker, and a menu of rows under it; the chip, the icons and the DJ's row are gone from the panel", async () => {
  const e = makeEnv();
  e.BUTTONS = buttons({ 1: "0000000000000000000001" });
  e.PROGRAM_LIBRARY_KEY = KEY;
  const f = installFetch();
  try {
    const html = await (await worker.fetch(new Request(`https://x.test/buttons/${KEY}/wiim`), e)).text();
    assert.match(html, /<button type="button" class="nbdots" data-menu aria-haspopup="dialog" aria-expanded="false" aria-controls="nbmenu" aria-label="More for this song" hidden>/);
    const menu = html.slice(html.indexOf('<div class="nbmenu" id="nbmenu" hidden>'), html.indexOf("</div></div></div>", html.indexOf('<div class="nbmenu" id="nbmenu" hidden>')));
    const rows = [...menu.matchAll(/<(?:a|button)[^>]* class="nbmrow([^"]*)"[^>]*>(?:<svg[^]*?<\/svg>)?<b>([^<]*)<\/b>/g)].map((m) => `${m[1].trim()}=${m[2]}`);
    assert.deepEqual(rows, ["=About this song", "nbalbum=Play the album", "nbalb=Album in Spotify", "nbart=Artist in Spotify", "nblist=Playlist in Spotify", "nbtidal=", "nbjust=Just played"],
      "the rows in the order drawn; the Tidal row is named by the script, so a Spotify house reads no Tidal");
    assert.ok(menu.includes('<a class="nbmrow nbdj" href="#" hidden><span class="nbwho"></span>'), "the DJ's page is a row of the menu");
    assert.ok(!/class="nbabout"|class="nbout /.test(html), "no chip and no round service icons left in the panel");
    // The script: the album row only for an album of more than one song that
    // Spotify can start here; the two Spotify pages only while Spotify plays.
    assert.ok(html.includes("pa.hidden = !(aid && spot && Number(o.albumN) > 1)"));
    assert.ok(html.includes('"https://open.spotify.com/album/" + encodeURIComponent(aid)') && html.includes('"https://open.spotify.com/artist/" + encodeURIComponent(rid)'));
    assert.ok(!html.includes("open.spotify.com/track/"), "never the song's own link: it restarts the song and loses the set (measured 2026-11-02)");
    assert.ok(html.includes('body.set("do", "album"); body.set("device", dev); body.set("album", uri);'), "Play the album goes through the bar's own door");
  } finally { f.restore(); }
});

test("Play the album: the door starts Spotify's album on the speaker from its first song; only an album id, only from the page's script", async () => {
  const e = makeEnv();
  e.BUTTONS = buttons({ 1: "0000000000000000000001" });
  e.PROGRAM_LIBRARY_KEY = KEY;
  e.ROOM_DEVICES = JSON.stringify(["Pro Plus", "Ultra"]);
  const f = installFetch();
  const inner = globalThis.fetch;
  const plays = [], sets = [];
  const now = { context: null, playing: true, device: "Pro Plus" };
  globalThis.fetch = async (u, init = {}) => {
    const url = new URL(String(u)); const m = init.method ?? "GET";
    if (url.pathname === "/v1/me/player/devices") return Response.json({ devices: [{ id: "d-pro", name: "Pro Plus" }, { id: "d-ul", name: "Ultra" }] });
    if (/^\/v1\/me\/player\/(shuffle|repeat)$/.test(url.pathname) && m === "PUT") { sets.push(`${url.pathname.split("/").pop()}=${url.searchParams.get("state")}`); return new Response(null, { status: 204 }); }
    if (url.pathname === "/v1/me/player/play" && m === "PUT") {
      const body = JSON.parse(init.body || "{}");
      plays.push({ device: url.searchParams.get("device_id"), body });
      now.context = body.context_uri;
      return new Response(null, { status: 204 });
    }
    if (url.pathname === "/v1/me/player" && m === "GET") return Response.json({ is_playing: now.playing, device: { id: now.device === "Pro Plus" ? "d-pro" : "d-ul", name: now.device },
      context: now.context ? { uri: now.context } : null, item: { uri: "spotify:track:x", name: "X", artists: [] } });
    return inner(u, init);
  };
  try {
    const door = (body, headers = { accept: "application/json", origin: "https://x.test" }) => worker.fetch(new Request(`https://x.test/buttons/${KEY}/wiim/transport`,
      { method: "POST", headers, body: new URLSearchParams(body) }), e);
    assert.deepEqual(await (await door({ do: "album", device: "Pro Plus", album: ALBUM })).json(), { ok: true, code: "ok" });
    assert.deepEqual(plays, [{ device: "d-pro", body: { context_uri: ALBUM, offset: { position: 0 }, position_ms: 0 } }], "the whole album, from its first song");
    assert.deepEqual(sets, ["shuffle=false", "repeat=off"], "in the album's own order");
    // Anything that is not an album's id is refused before Spotify is asked.
    for (const bad of ["spotify:playlist:37i9dQZF1DXcBWIGoYBM5M", "spotify:track:4RcpHyy4rL1RrB89Di3HrJ", "", "spotify:album:short"]) {
      const out = await (await door({ do: "album", device: "Pro Plus", album: bad })).json();
      assert.deepEqual(out, { ok: false, code: "failed" }, bad);
    }
    assert.equal(plays.length, 1, "nothing more was sent");
    assert.deepEqual(await albumOn(e, { name: "Pro Plus" }, "spotify:artist:4ab2tQaaTr2TnairelOwvO"), { code: "failed" });
    // A plain form cannot start an album: only the page's own script.
    assert.equal((await door({ do: "album", device: "Pro Plus", album: ALBUM }, {})).status, 400);
    // READ FRESH (the review, 2026-12-13): a panel minutes old must not take
    // a speaker away from the radio or the TV. Spotify paused, or playing in
    // another room: "gone", and nothing is sent.
    now.playing = false;
    assert.deepEqual(await (await door({ do: "album", device: "Pro Plus", album: ALBUM })).json(), { ok: false, code: "gone" });
    now.playing = true; now.device = "Ultra";
    assert.deepEqual(await (await door({ do: "album", device: "Pro Plus", album: ALBUM })).json(), { ok: false, code: "gone" });
    assert.equal(plays.length, 1, "still only the first start");
    // AN ALBUM PAUSED FROM THE BAR plays again from the bar: the album
    // itself, at the song and the place the pause wrote down.
    now.device = "Pro Plus";
    const SONG = "spotify:track:1234567890123456789012";
    const note = { at: Date.now(), device: "Pro Plus", track: "Brokedown Luck", uri: SONG, pid: null, positionMs: 61_000, albumUri: ALBUM };
    assert.equal(pausedFor(e, note).again, true, "the bar's play is offered");
    assert.equal(pausedFor(e, { ...note, albumUri: undefined }).again, false, "as before for a song with no set behind it");
    await programsKV(e).put(PAUSE_NOTE_KEY, JSON.stringify(note));
    assert.deepEqual(await playAgainOn(e, { name: "Pro Plus" }), { code: "ok" });
    assert.deepEqual(plays.at(-1), { device: "d-pro", body: { context_uri: ALBUM, offset: { uri: SONG }, position_ms: 61_000 } });
    assert.equal(await programsKV(e).get(PAUSE_NOTE_KEY), null, "the note is used up");
  } finally { globalThis.fetch = inner; f.restore(); }
});

test("the TV: one More button on the band and the display, and the song's menu as a screen of rows; no Spotify pages there", () => {
  const o = { state: "playing", track: "Brokedown Luck", artists: "Nicole Atkins", album: "Drama", device: "Pro Plus", pausable: "Pro Plus",
    uri: "spotify:track:x", albumUri: ALBUM, albumN: 11, artistUri: ARTIST, artistName: "Nicole Atkins",
    preset: { btn: 2, name: "New Arrivals", endless: true }, who: { dj: "new-arrivals", name: "New Arrivals", kind: "house", btn: 2, endless: true },
    lan: { hands: true, speakers: { "Pro Plus": { state: "play", source: "Spotify" } } } };
  const b = tvBand(o, PRO, 3_000);
  assert.deepEqual(b.more, { album: { uri: ALBUM, name: "Drama", device: "Pro Plus" }, dj: { key: "new-arrivals", name: "New Arrivals" } });
  // A single has no album to go to; a song Spotify cannot be driven for has
  // no Play the album; with no DJ either, there is no menu to carry.
  assert.equal(tvBand({ ...o, albumN: 1 }, PRO, 3_000).more.album, null);
  assert.equal(tvBand({ ...o, pausable: null }, PRO, 3_000).more.album, null);
  assert.equal(tvBand({ ...o, albumN: 1, who: { name: "Somebody's list" } }, PRO, 3_000).more, null);
  assert.equal(tvBand({ state: "quiet" }, PRO, 3_000).more, null);

  const html = renderTv({ base: `/buttons/${KEY}`, rooms: [PRO], room: PRO, now: o });
  assert.match(html, /<button type="button" class="iconbtn bmore" data-f="more" data-open="more" aria-label="More for this song"><svg/, "the band's one button, shown at once when the song has a row");
  const dis = html.slice(html.indexOf('<div class="view vdis"'), html.indexOf('<div class="view vmove"'));
  assert.match(dis, /class="iconbtn dmove"[^>]*>[^]*?<\/button><button type="button" class="pill dmore" data-f="d-more" data-open="more" aria-label="More for this song" hidden>More<\/button><button type="button" class="pill dpre" data-f="d-presets" data-open="ctl">Home<\/button>/, "Move, More, Home");
  assert.ok(!/class="iconbtn (babout|btune|dabout|dtune)"/.test(html), "About and Tune are rows of the menu now");
  const menu = html.slice(html.indexOf('<div class="view vmore"'), html.indexOf('<div class="view vabout"'));
  assert.deepEqual([...menu.matchAll(/class="orow (\w+)" data-f="([^"]+)"/g)].map((m) => `${m[1]}=${m[2]}`), ["oabout=o-about", "owho=o-who", "oalbum=o-album", "oartist=o-artist", "oret=o-ret", "odj=o-dj", "otune=o-tune"]);
  assert.ok(menu.includes('<button type="button" class="orow oabout" data-f="o-about" data-open="about" hidden><b>About this song</b>') && menu.includes('data-album hidden><b>Play the album</b>'));
  assert.ok(!/spotify\.com/i.test(menu), "a TV has no Spotify app to open");
  // The script: the menu remembers where it was opened from, so Back from
  // About lands on the menu; the album goes through the same door.
  assert.ok(html.includes('backTo = v === "more" ? moreFrom :'));
  assert.ok(html.includes('if (v === "back") { v = backTo; if (v === "dis" && !look(band)) v = "ctl"; }'), "Back never lands on a song page that has gone");
  assert.ok(html.includes('body: "do=album&device=" + enc(dev) + "&album=" + enc(uri)'));
  assert.ok(html.includes('main.tv[data-view=more] .vmore{display:flex}'));
  // A search that came back: the dot on More, and words on the About row
  // (the owner, 2026-12-13: "add the articles are in words first").
  assert.ok(html.includes('all(".bmore,.dmore").forEach(function (el) { el.classList.toggle("news", dot); });'));
  assert.ok(html.includes('dot && !wide ? (news.n ? "Articles are in" : "The search found nothing more") : ""'));
  // With nothing the menu could show, the band's button waits hidden.
  assert.match(renderTv({ base: `/buttons/${KEY}`, rooms: [PRO], room: PRO, now: { state: "quiet" } }),
    /class="iconbtn bmore" data-f="more" data-open="more" aria-label="More for this song" hidden>/);
});
