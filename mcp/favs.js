// FAVORITES, THE LIST'S OWN BOOKKEEPING (the owner, 2026-12-16: "a way to
// flag certain songs that i want to keep, either to listen to again or to do
// some research on"; then "option B but make it a heart").
//
// The list itself is a Spotify playlist, "Favorites". The house keeps beside
// it only what Spotify does not know: which songs (their ids), when each was
// hearted and which DJ played it, and what is still owed to the playlist. No
// title, artist or cover: Spotify's terms (IV.3.1.1, read 2026-12-16) let an
// app keep none of those for good, so a page reads them from the playlist.
//
// One document in the ledger (station.js, endless_state `favs`), changed only
// here, one step at a time, so two taps at once can never lose one another.
// Pure: the Durable Object and the tests' fake run the same function.
//
// A song's state `s`:
//   add    hearted; the playlist is owed it
//   on     on the playlist
//   drop   unhearted; the playlist is owed its removal
//   gone   removed. Kept a day, so Undo gives back its date and its DJ.
// `r` is the moment it last changed. A write to Spotify is settled only
// against the `r` it was made for, so a tap that lands meanwhile stays owed;
// each change of a song has an `r` of its own, two in one millisecond too.

export const FAV_MAX = 500;
// One writer at a time holds the playlist; a writer that died lets go by itself.
export const FAV_LEASE_MS = 45_000;
// A list read from Spotify says nothing about a song changed this close to
// the reading: the write and the read may have crossed.
export const FAV_SETTLE_MS = 60_000;
export const FAV_GONE_MS = 24 * 60 * 60 * 1000;

const ID = /^[A-Za-z0-9]{22}$/;
export const favId = (uri) => /^spotify:track:([A-Za-z0-9]{22})$/.exec(String(uri ?? ""))?.[1] ?? null;
const hearted = (x) => x?.s === "on" || x?.s === "add";
const owedOf = (songs) => Object.entries(songs).filter(([, x]) => x.s === "add" || x.s === "drop")
  .map(([id, x]) => ({ id, s: x.s, r: x.r, at: x.at, ...(Number.isInteger(x.pos) ? { pos: x.pos } : {}) }));
const countOf = (songs) => Object.values(songs).filter(hearted).length;

// Whether one song is hearted, and which playlist the list is: what a look
// asks, beside the player it already reads.
export function favOf(doc, uri) {
  const id = favId(uri);
  return { uri: id ? uri : null, on: !!id && hearted(doc?.songs?.[id]), list: doc?.pid ?? null };
}

// One step. → { doc, out }: `doc` the document to write, or null when nothing
// changed; `out` the answer.
export function favsStep(doc, op, args = {}, now = Date.now()) {
  const d = { pid: null, lock: null, ...(doc ?? {}), songs: { ...(doc?.songs ?? {}) } };
  const held = d.lock && now - d.lock.at < FAV_LEASE_MS ? d.lock : null;
  const mine = held && args.token && held.token === args.token;
  const no = (out) => ({ doc: null, out });
  const yes = (out) => ({ doc: d, out });

  if (op === "fav-has") return no({ ok: true, ...favOf(d, args.uri) });
  if (op === "fav-read") {
    return no({ ok: true, pid: d.pid, libAt: d.libAt ?? 0, away: !!d.away, songs: d.songs, owed: owedOf(d.songs).length, n: countOf(d.songs) });
  }

  // A TAP: the heart on or off. `at` and `dj` are the first tap's, and an
  // Undo inside the day gives them back.
  if (op === "fav-set") {
    if (!ID.test(String(args.id ?? ""))) return no({ ok: false, code: "no-song" });
    const had = d.songs[args.id];
    if (args.on) {
      if (hearted(had)) return no({ ok: true, on: true, had: true, owed: had.s === "add" });
      if (countOf(d.songs) >= FAV_MAX) return no({ ok: false, code: "full" });
      const back = had ? { at: had.at, ...(had.dj ? { dj: had.dj } : {}) } : null;
      d.songs[args.id] = { at: now, ...(args.dj ? { dj: String(args.dj).slice(0, 60) } : {}), ...(back ?? {}), s: "add", r: Math.max(now, (had?.r ?? 0) + 1),
        ...(Number.isInteger(args.pos) && args.pos >= 0 && args.pos < 10_000 ? { pos: args.pos } : {}) };
      return yes({ ok: true, on: true, owed: true });
    }
    if (had && !hearted(had)) return no({ ok: true, on: false, had: true, owed: had.s === "drop" });
    const { pos: _pos, ...rest } = had ?? { at: now };
    d.songs[args.id] = { ...rest, s: "drop", r: Math.max(now, (had?.r ?? 0) + 1) };
    return yes({ ok: true, on: false, owed: true });
  }

  // THE WRITER: takes the list, is told what is owed, says what it wrote and
  // is told what came in meanwhile. The last answer lets go in the same step
  // that finds nothing owed, so no tap falls between.
  if (op === "fav-lease") {
    const owed = owedOf(d.songs);
    if (!owed.length) return no({ ok: true, owed: [] });
    if (held && !mine) return no({ ok: true, busy: true, owed });
    d.lock = { token: String(args.token), at: now };
    return yes({ ok: true, pid: d.pid, owed });
  }
  if (op === "fav-pid") {
    if (!mine || !ID.test(String(args.pid ?? ""))) return no({ ok: false, code: "not-yours" });
    d.pid = args.pid; d.lock = { ...held, at: now }; d.libAt = now; delete d.away;
    return yes({ ok: true });
  }
  if (op === "fav-settle") {
    if (!mine) return no({ ok: false, code: "not-yours", owed: [] });
    for (const { id, r } of Array.isArray(args.done) ? args.done : []) {
      const x = d.songs[id];
      if (!x || x.r !== r) continue;
      const { pos: _pos, ...rest } = x;
      if (x.s === "add") d.songs[id] = { ...rest, s: "on", r: now };
      else if (x.s === "drop") d.songs[id] = { ...rest, s: "gone", r: now };
    }
    const owed = owedOf(d.songs);
    d.lock = owed.length && !args.stop ? { ...held, at: now } : null;
    return yes({ ok: true, owed });
  }
  // Spotify no longer knows the playlist at all: every song is owed to a new one.
  if (op === "fav-lost") {
    if (!args.pid || d.pid !== args.pid) return no({ ok: true });
    d.pid = null;
    for (const [id, x] of Object.entries(d.songs)) if (x.s === "on") d.songs[id] = { ...x, s: "add", r: now };
    return yes({ ok: true });
  }

  // WHAT THE PLAYLIST HOLDS, read whole (`ids`: [id, added-at]): a song taken
  // out in Spotify leaves the house's list, one put in there joins it. Never
  // on a list that came back empty over three songs or more: that is asked,
  // not followed (`emptied`), until the owner says which. `partial` is a list
  // too long to be read whole: what is on it joins, and nothing leaves by it.
  if (op === "fav-sync") {
    if (!args.pid || args.pid !== d.pid) return no({ ok: false, code: "other-list" });
    const ids = (Array.isArray(args.ids) ? args.ids : []).filter((x) => Array.isArray(x) && ID.test(String(x[0])));
    const before = Number(args.startedAt) - FAV_SETTLE_MS;
    const on = Object.entries(d.songs).filter(([, x]) => x.s === "on" && x.r < before);
    if (!ids.length && on.length >= 3 && !args.follow && !args.partial) return no({ ok: true, emptied: on.length });
    const there = new Map(ids.map(([id, at]) => [id, Number(at) || 0]));
    let changed = false;
    if (!args.partial) for (const [id] of on) if (!there.has(id)) { d.songs[id] = { ...d.songs[id], s: "gone", r: now }; changed = true; }
    for (const [id, at] of there) {
      const x = d.songs[id];
      if (x && (x.s !== "gone" || x.r >= before)) continue;
      d.songs[id] = { ...(x ?? {}), at: at || now, s: "on", r: now }; changed = true;
    }
    for (const [id, x] of Object.entries(d.songs)) if (x.s === "gone" && now - x.r > FAV_GONE_MS) { delete d.songs[id]; changed = true; }
    return changed ? yes({ ok: true, songs: d.songs }) : no({ ok: true, songs: d.songs });
  }
  // The owner's word over an emptied playlist: the songs put back.
  if (op === "fav-refill") {
    let n = 0;
    for (const [id, x] of Object.entries(d.songs)) if (x.s === "on") { d.songs[id] = { ...x, s: "add", r: now }; n += 1; }
    return n ? yes({ ok: true, n }) : no({ ok: true, n });
  }
  // Whether the playlist is still in the account's library, as last looked.
  if (op === "fav-lib") {
    d.libAt = now; if (args.away) d.away = true; else delete d.away;
    return yes({ ok: true });
  }
  return no({ ok: false, code: "unknown-op" });
}
