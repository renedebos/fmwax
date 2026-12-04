// THE SONGS PLAYED (the owner, 2026-12-03: "what if i want to keep a master
// list of all the songs played that goes back quite a bit ... it would help
// with deciding what to select for playlists"). One list, kept for good in
// the ledger (station.js `plays`), of what actually PLAYED: not what a DJ
// wrote (that is the house's week, week.js, thirty days and then gone).
//
// Where a play comes from:
// - Spotify's own history of the account (its last 50 plays, each 30 seconds
//   or more, whichever speaker or phone played it, with the playlist it came
//   from). The endless watch already reads it now and then; every reading is
//   kept here, and while music plays the watch reads it at least once an
//   hour so no play falls off the end of the 50 (PLAYS_EVERY_MS), and once
//   more after the music stops. One Spotify call a reading.
// - a Tidal song on a WiiM, as the home helper reads the speaker: once it is
//   30 seconds in. No call to anyone.
// - not yet: the radio, Pandora (no song the house can name twice the same
//   way), and anything before the list began (Spotify hands an app only the
//   last 50; the account's own data export holds the years before).
//
// What the list does not know: which speaker a Spotify song played on (the
// history does not say), and a song skipped inside its first 30 seconds.
//
// Never a reason anything else fails: a ledger that does not answer keeps
// nothing, and Spotify's history holds the plays for the next reading.
// Unbudgeted, like the week: a Cloudflare call must not crowd out a Spotify one.
import { station, stationStub } from "./station.js";
import { presetOf } from "./week.js";

// While music plays, the history is read at least this often: 50 songs in an
// hour is a skip every 72 seconds.
export const PLAYS_EVERY_MS = 60 * 60 * 1000;
// A song counts once it has played this long, as Spotify's own history counts.
export const PLAY_COUNTS_MS = 30 * 1000;

// Whether this look of the watch should read Spotify's history for the list:
// playing, and an hour since the last reading; or stopped since one.
export function playsDue(state, playing, now) {
  return playing ? now - (Number(state?.playsAt) || 0) >= PLAYS_EVERY_MS : state?.playsOwed === true;
}

// Spotify's history as the watch read it (endless.js recentPlaysAll) -> rows.
// `lists`: { playlistId: { dj, btn } } for the DJ presets as they stand now;
// the ledger prefers the DJ who wrote the song there, when it knows.
export function spotifyPlayRows(env, plays, lists = {}) {
  return (plays ?? []).filter((x) => x?.uri && x.at).map((x) => {
    const own = x.pid ? lists[x.pid] ?? null : null;
    return { at: x.at, uri: x.uri, artists: x.artists ?? null, title: x.title ?? null, album: x.album ?? null,
      len: x.len ?? null, catalog: "spotify", context: x.context ?? null, playlist: x.pid ?? null,
      dj: own?.dj ?? null, btn: own?.btn ?? (x.pid ? presetOf(env, x.pid) : null), speaker: null, via: "history" };
  });
}

// What the home helper heard that the list does not have from Spotify: a
// Tidal song on a WiiM, playing and 30 seconds in, that the reading before
// did not already show past that mark. `prev` is the helper's last document.
export function tidalHeard(prev, speakers, now) {
  const out = [];
  for (const [name, r] of Object.entries(speakers ?? {})) {
    if (r?.state !== "play" || !/^tidal$/i.test(String(r.source ?? "")) || !r.trackId || !r.track || !r.pos) continue;
    if (!(r.pos.ms >= PLAY_COUNTS_MS)) continue;
    const was = prev?.speakers?.[name] ?? null;
    if (was && was.trackId === r.trackId && was.pos?.ms >= PLAY_COUNTS_MS && was.pos.ms <= r.pos.ms) continue;
    out.push({ at: Math.round((now - r.pos.ms) / 1000) * 1000, uri: `tidal:track:${r.trackId}`, artists: r.artists ?? null,
      title: r.track, album: r.album ?? null, len: r.pos.of, catalog: "tidal", speaker: name, via: "helper",
      // `at` is when the song began, by this reading. The same song on the
      // same speaker that began before this one could have ended is this play
      // read again (a seek back, a reading the house lost); one that began
      // after it is the song played again (Codex's review, 2026-12-03: a
      // wider window dropped a song played twice running). Ten seconds short
      // of its length, for readings a few seconds apart.
      within: Math.max(r.pos.of - 10000, PLAY_COUNTS_MS) });
  }
  return out;
}

// Rows into the list. Answers how many were new, or null when the ledger did
// not take them.
export async function logPlays(env, rows) {
  if (!env?.STATION || !rows?.length) return 0;
  let added = 0;
  try {
    for (let i = 0; i < rows.length; i += 100) {
      const got = await station(env, "plays-add", { rows: rows.slice(i, i + 100) }, { unbudgeted: true });
      if (!got?.ok) return null;
      added += Number(got.added) || 0;
    }
  } catch { return null; }
  return added;
}

// How long the list is and from when to when, or null.
export async function playsStats(env) {
  if (!env?.STATION) return null;
  try {
    const got = await station(env, "plays-stats", {}, { unbudgeted: true });
    return got?.ok ? { count: got.count, first: got.first, last: got.last } : null;
  } catch { return null; }
}

// The list as a file for a spreadsheet, made by the ledger and handed on
// unread: a long list is more than a request's own few milliseconds can make.
// `year`: only that year's plays, by the house's own clock.
export async function playsFile(env, { tz = "UTC", year = 0 } = {}) {
  const r = await stationStub(env).fetch("https://station/", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ op: "plays-csv", args: { tz, ...(year ? { year } : {}) } }),
  });
  if (!r.ok) throw new Error(`the ledger answered ${r.status}`);
  return r.body;
}
