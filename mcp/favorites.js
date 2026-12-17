// FAVORITES (the owner, 2026-12-16: a heart on the playing song, the list on
// the Shelf and in Spotify, and Just played for the song that got away).
//
// The list IS a Spotify playlist, "Favorites", made by the first heart; the
// house keeps only ids, dates, DJs and what it still owes (favs.js, which
// says why). So a heart tapped while Spotify is limiting the house, or while
// it does not answer, is kept and reaches the playlist at the next tap or
// when the page is next opened.
//
// Spotify's calls: a heart is two (the song out, so it can never be there
// twice, then in at the top), taking one off is one, the page one for each
// hundred songs and, every six hours, one more to see that the playlist is
// still in the library. Just played is one.
import { favId, favOf } from "./favs.js";
import { recentPlaysAll } from "./endless.js";
import { findDj } from "./house.js";
import { startAlbumOnDevice, startPlaylistOnDevice, startUrisOnDevice } from "./playback.js";
import { catalogFor, minutesLeft, throttledUntil, withBudget } from "./services.js";
import { catalogAvailable } from "./room.js";
import { station } from "./station.js";

export const FAV_NAME = "Favorites";
export const JUST_MAX = 20;
const FAV_PAGES = 5; // a hundred songs each: FAV_MAX
const FAV_LIB_MS = 6 * 60 * 60 * 1000;
const PLAYLIST = /^[A-Za-z0-9]{22}$/;
// The playlist's own line in Spotify, and how the house knows it for its own
// when it has lost its id: these words exactly, never the name, which anybody
// may have given a playlist of theirs.
export const FAV_TEXT = "The songs you hearted in fmwax. Take one out here or there: both follow.";
// How long one step at Spotify may take. Two of them and the ledger's word
// between fit inside the writer's lease (FAV_LEASE_MS) with time over for a
// call given up on to land, before another writer may start.
const FAV_STEP_MS = 20_000;
const free = { unbudgeted: true };

// A house with Spotify and a ledger. Nothing about hearts is drawn elsewhere.
export const favsHere = (env) => !!env?.STATION && catalogAvailable(env, "spotify");

// Whether the song of a bar's answer is hearted, or null where that cannot be
// said (no Spotify song, no ledger, a ledger that did not answer): no heart is
// drawn then. `got` is the look's own ledger answer, which says it for the
// song the house last kept; any other song is one small question more.
export async function favMark(env, uri, got = null) {
  if (!favsHere(env) || !favId(uri)) return null;
  if (got?.fav?.uri === uri) return got.fav;
  try { const a = await station(env, "fav-has", { uri }, free); return a?.ok ? favOfAnswer(a) : null; } catch { return null; }
}
const favOfAnswer = (a) => ({ uri: a.uri, on: !!a.on, list: a.list ?? null });

// WHAT IS OWED, WRITTEN. One writer at a time; what comes in while it writes
// it takes too. → "ok", "waiting" (kept, not written: `mins` when it is
// Spotify's limit) or "busy" (another tap's writer has it).
async function settleFavs(env, budget) {
  const step = () => AbortSignal.timeout(env.__favStepMs ?? FAV_STEP_MS);
  const token = crypto.randomUUID();
  const lease = await station(env, "fav-lease", { token }, free);
  if (!lease?.owed?.length) return { code: "ok" };
  if (lease.busy) return { code: "busy" };
  const letGo = () => station(env, "fav-settle", { token, done: [], stop: true }, free).catch(() => null);
  const until = await throttledUntil(env);
  if (until) { await letGo(); return { code: "waiting", mins: minutesLeft(until) }; }
  const cat = catalogFor(withBudget(env, budget), "spotify");
  let pid = lease.pid, owed = lease.owed;
  try {
    for (let round = 0; owed.length && round < 6; round++) {
      let fresh = false;
      if (!pid) {
        // ONE ALREADY THERE FIRST (Codex, 2026-12-16): made by a Worker that
        // stopped before it could say so, or the list of a ledger since lost.
        // A listing that fails makes nothing: it is asked again next time.
        const signal = step();
        let id = null;
        for (let at = 0, i = 0; !id && at !== null && i < 6; i++) {
          if (signal.aborted) throw signal.reason;
          const page = await cat.myPlaylists(at);
          id = page.playlists.find((p) => p.description === FAV_TEXT)?.id ?? null; at = page.next;
        }
        if (!id) {
          id = (await cat.createPlaylist({ name: FAV_NAME, public: false, description: FAV_TEXT, signal }))?.id;
          if (!PLAYLIST.test(String(id ?? ""))) throw new Error("Spotify gave no playlist id");
          fresh = true;
        }
        // Not ours to write any more: the next writer finds the playlist by its words.
        if (!(await station(env, "fav-pid", { token, pid: id }, free))?.ok) return { code: "busy" };
        pid = id;
      }
      // The newest end up on top, so the oldest hundred go in first. An Undo
      // goes back to its own place, by itself.
      const placed = owed.filter((x) => x.s === "add" && x.pos !== undefined);
      const rest = owed.filter((x) => !placed.includes(x)).sort((a, b) => a.at - b.at);
      const batch = placed.length ? placed.slice(0, 1) : rest.slice(0, 100);
      const uri = (x) => `spotify:track:${x.id}`;
      const signal = step();
      if (!fresh) await cat.removeItems(pid, batch.map(uri), signal);
      const adds = batch.filter((x) => x.s === "add").reverse();
      if (adds.length) {
        const pos = adds[0].pos ?? 0;
        // A list grown shorter since has no such place: the top, then.
        try { await cat.insertItems(pid, adds.map(uri), pos, signal); }
        catch (err) { if (!pos || err?.status !== 400) throw err; await cat.insertItems(pid, adds.map(uri), 0, signal); }
      }
      const out = await station(env, "fav-settle", { token, done: batch.map(({ id, r }) => ({ id, r })) }, free);
      if (!out?.ok) return { code: "busy" };
      owed = out.owed;
    }
    if (owed.length) await letGo();
    return { code: owed.length ? "waiting" : "ok" };
  } catch (err) {
    // A playlist Spotify no longer knows: the songs are owed to a new one,
    // which the next heart or the page makes.
    if (err?.status === 404 && pid) { try { await station(env, "fav-lost", { pid }, free); } catch { /* found again next time */ } }
    // A call with no answer may still land (Codex, 2026-12-16): the list is
    // not let go, so nobody writes until the lease is out and it has. Then
    // the song, still owed, is written as the last tap said.
    if (err?.budgetExhausted || (err?.status && ![502, 504].includes(err.status))) await letGo();
    const t = err?.status === 429 ? await throttledUntil(env) : 0;
    return { code: "waiting", ...(t ? { mins: minutesLeft(t) } : {}) };
  }
}

// A TAP ON A HEART. → { code, on, mins? }: "ok", "waiting" (kept here, not
// in Spotify yet), "full", "no-song" or "failed" (nothing kept).
export async function favTap(env, { uri, on, dj = null, pos = null }, budget = { remaining: 12 }) {
  const id = favId(uri);
  if (!favsHere(env) || !id) return { code: "no-song", on: false };
  let set;
  try { set = await station(env, "fav-set", { id, on: !!on, dj: findDj(env, dj)?.key ?? null, ...(pos === null ? {} : { pos }) }, free); }
  catch { return { code: "failed", on: !on }; }
  if (!set?.ok) return { code: set?.code ?? "failed", on: false };
  if (!set.owed) return { code: "ok", on: set.on };
  let out;
  try { out = await settleFavs(env, budget); } catch { out = { code: "waiting" }; }
  // Another tap's writer takes this one with it before it lets go.
  return { ...out, code: out.code === "busy" ? "ok" : out.code, on: set.on };
}

const art = (images, min = 100) => {
  const ok = (images ?? []).filter((i) => /^https:\/\/i\.scdn\.co\//.test(String(i?.url ?? "")));
  return (ok.filter((i) => (i.width ?? 0) >= min).sort((a, b) => a.width - b.width)[0] ?? ok[0])?.url ?? null;
};

// THE FAVORITES PAGE'S LIST. → { state, songs, waiting, mins?, pid, away?, long?, n }
// (`long`: the playlist holds more than is read, see fav-sync's `partial`):
//   ok       the songs, newest first, as the playlist has them
//   none     nothing hearted yet
//   emptied  the playlist is empty and the house remembers `n` songs
//   limited  Spotify's limit (`mins`)
//   unread   Spotify did not answer
export async function favList(env, now = Date.now()) {
  let book;
  try { book = await station(env, "fav-read", {}, free); } catch { book = null; }
  if (!book?.ok) return { state: "unread", songs: [] };
  if (!book.pid && !book.n && !book.owed) return { state: "none", songs: [] };
  const budget = { remaining: 24 };
  let waiting = book.owed;
  const until = await throttledUntil(env);
  if (until) return { state: "limited", songs: [], n: book.n, mins: minutesLeft(until), pid: book.pid };
  if (waiting) {
    try { await settleFavs(env, budget); book = await station(env, "fav-read", {}, free); waiting = book.owed; } catch { /* said as waiting */ }
  }
  if (!book.pid) return { state: "unread", songs: [], n: book.n, waiting };
  const cat = catalogFor(withBudget(env, budget), "spotify");
  const rows = [];
  let cursor = 0, whole = false;
  try {
    for (let i = 0; i < FAV_PAGES && cursor !== null; i++) {
      const page = await cat.dated(book.pid, cursor);
      rows.push(...page.items); cursor = page.next;
    }
    whole = cursor === null;
  } catch (err) {
    if (err?.status === 404) { try { await station(env, "fav-lost", { pid: book.pid }, free); } catch { /* next time */ } }
    const t = err?.status === 429 ? await throttledUntil(env) : 0;
    return { state: t ? "limited" : "unread", songs: [], n: book.n, waiting, pid: book.pid, ...(t ? { mins: minutesLeft(t) } : {}) };
  }
  // A song there twice (put in by hand in Spotify) is one row.
  const seen = new Set(), list = [];
  rows.forEach((it, pos) => {
    const t = it?.item ?? it?.track, id = favId(t?.uri);
    if (!id || seen.has(id)) return;
    seen.add(id); list.push({ id, pos, at: Date.parse(it.added_at ?? "") || 0, t });
  });
  let songs = book.songs;
  {
    let sync = null;
    try { sync = await station(env, "fav-sync", { pid: book.pid, ids: list.map((x) => [x.id, x.at]), startedAt: now, partial: !whole }, free); } catch { sync = null; }
    if (sync?.emptied) return { state: "emptied", songs: [], n: sync.emptied, pid: book.pid };
    if (sync?.songs) songs = sync.songs;
  }
  let away = book.away;
  if (now - book.libAt > FAV_LIB_MS) {
    try {
      let found = false, at = 0;
      for (let i = 0; i < 4 && !found && at !== null; i++) {
        const page = await cat.myPlaylists(at);
        found = page.playlists.some((p) => p.id === book.pid); at = page.next;
      }
      away = !found;
      await station(env, "fav-lib", { away }, free);
    } catch { /* looked again at the next opening */ }
  }
  return { state: list.length ? "ok" : "none", pid: book.pid, waiting, ...(away ? { away: true } : {}), ...(whole ? {} : { long: true }),
    // A song just taken out, if Spotify's list still shows it, is out.
    songs: list.filter(({ id }) => !songs[id] || songs[id].s === "on" || songs[id].s === "add").map(({ id, pos, at, t }) => ({
      uri: t.uri, pos, at: songs[id]?.at || at, dj: songs[id]?.dj ?? null,
      title: String(t.name ?? ""), artists: (t.artists ?? []).map((a) => a?.name).filter(Boolean).join(", "),
      album: String(t.album?.name ?? ""), ms: Number(t.duration_ms) || 0, isrc: String(t.external_ids?.isrc ?? ""),
      albumUri: /^spotify:album:[A-Za-z0-9]{22}$/.test(String(t.album?.uri ?? "")) ? t.album.uri : null,
      albumN: Number(t.album?.total_tracks) || 0, art: art(t.album?.images),
    })) };
}

// The owner's answer to an emptied playlist, or to one no longer in the
// library: the songs or the playlist put back, or the empty list followed.
export async function favMend(env, what) {
  try {
    const book = await station(env, "fav-read", {}, free);
    if (!book?.pid) return "failed";
    const cat = catalogFor(withBudget(env, { remaining: 16 }), "spotify");
    if (what === "library") { await cat.follow(book.pid); await station(env, "fav-lib", { away: false }, free); return "back"; }
    if (what === "empty") { await station(env, "fav-sync", { pid: book.pid, ids: [], startedAt: Date.now(), follow: true }, free); return "emptied"; }
    if (what === "refill") {
      await station(env, "fav-refill", {}, free);
      return (await settleFavs(env, { remaining: 20 })).code === "ok" ? "refilled" : "waiting";
    }
  } catch { /* said as failed */ }
  return "failed";
}

// JUST PLAYED: the last songs heard, newest first, each once. Spotify's own
// history, asked now, because the list the house keeps (plays.js) can be an
// hour behind while music plays; that list alone, with no sleeves, when
// Spotify cannot be asked (`behind`). Spotify's songs only: a song heard on
// Tidal has nothing Spotify can keep.
export async function justPlayed(env) {
  const [all, kept, book] = await Promise.all([
    recentPlaysAll(env),
    station(env, "plays-list", { limit: 80 }, free).then((a) => a?.rows ?? []).catch(() => []),
    station(env, "fav-read", {}, free).catch(() => null),
  ]);
  const rows = all ?? kept.filter((r) => r.catalog === "spotify");
  const seen = new Set(), songs = [];
  for (const x of [...rows].sort((a, b) => b.at - a.at)) {
    if (!favId(x.uri) || seen.has(x.uri)) continue;
    seen.add(x.uri); songs.push(x);
    if (songs.length === JUST_MAX) break;
  }
  const known = new Map(kept.filter((r) => r.dj).map((r) => [`${r.uri}|${r.playlist ?? ""}`, r.dj]));
  const djs = songs.map((x) => x.dj ?? known.get(`${x.uri}|${x.pid ?? ""}`) ?? null);
  if (all && djs.some((d, i) => !d && songs[i].pid)) {
    try {
      const got = await station(env, "plays-who", { pairs: songs.map((x) => [x.uri, x.pid ?? null]) }, free);
      djs.forEach((d, i) => { if (!d) djs[i] = got?.who?.[i] ?? null; });
    } catch { /* a row without its DJ */ }
  }
  return { behind: !all, unread: !all && !kept.length, marks: !!book?.ok, songs: songs.map((x, i) => ({
    uri: x.uri, at: x.at, title: x.title ?? "", artists: x.artists ?? "", art: x.art ?? null, dj: djs[i],
    on: ["on", "add"].includes(book?.songs?.[favId(x.uri)]?.s) })) };
}

// PLAY FROM THE PAGE, on the speaker it names. `all`: the list from its top;
// `song`: from that song on; `shuffle`: up to a hundred of them in a mixed
// order, sent as songs, because Spotify's own shuffle would stay on for every
// DJ's set after it; `album`: the album of one of them, from its first song.
export async function favPlay(env, { what, uri, album, device }, random = Math.random) {
  const until = await throttledUntil(env);
  if (until) return "limited";
  const budget = { remaining: 18 };
  try {
    if (what === "album") return await startAlbumOnDevice(env, { uri: album }, device, budget);
    const book = await station(env, "fav-read", {}, free);
    if (!book?.pid) return "failed";
    if (what === "shuffle") {
      const uris = Object.entries(book.songs).filter(([, x]) => x.s === "on").map(([id]) => `spotify:track:${id}`);
      for (let i = uris.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [uris[i], uris[j]] = [uris[j], uris[i]]; }
      if (!uris.length) return "failed";
      const out = await startUrisOnDevice(env, uris.slice(0, 100), device, budget);
      return out.unverified || out.warning ? "sent" : "ok";
    }
    if (what === "song" && !favId(uri)) return "failed";
    const out = await startPlaylistOnDevice(env, { id: book.pid, name: FAV_NAME, catalog: "spotify" }, device, budget,
      what === "song" ? { uri, positionMs: 0 } : null);
    return out.preset_safe ? "ok" : "sent";
  } catch (err) {
    return err?.noSuchDevice || err?.status === 404 || err?.status === 502 ? "asleep" : "failed";
  }
}
