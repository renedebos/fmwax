// THE ALBUM THE HOUSE STARTED LAST, for the end of it (the owner, 2026-12-30,
// after Fine's "Jazz dreams" from a New Arrivals song: "when the album stops
// after the last song there is no option to go back or play again ... only to
// go home or about this song"). An album sits on no preset, so when it ends
// the speaker holds a stopped song and nothing the house can start: the TV's
// round button was dim and More held About this song alone.
//
// So a start of an album as itself (Play the album, play now, Favorites, the
// bar's play of a paused album) writes down the album, its artist and the
// preset that was playing in that room before it. While the house is quiet
// and the home helper reads that speaker stopped on a Spotify song of that
// album, held as an album and not as a playlist's song, the TV and the tablet
// offer three ways on: the album again, more by the artist (play now's own
// start, by the artist's id), and back to that preset (its key, pressed by
// the helper).
//
// A claim about the speaker as the helper reads it now, never about the
// account: Spotify says nothing of a speaker it has let go. Kept twelve hours
// from the start. A leaf: only the store and the room's names, so the looks
// (looks.js, every few seconds) compile nothing more for it.
import { foldName, parseRoomDevices } from "./room.js";
import { programsKV } from "./services.js";

export const ALBUM_NOTE_KEY = "album:last";
export const ALBUM_NOTE_MS = 12 * 60 * 60 * 1000;

const ALBUM_URI = /^spotify:album:[A-Za-z0-9]{22}$/;
const ARTIST_URI = /^spotify:artist:[A-Za-z0-9]{22}$/;
const clip = (v, n) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);

export async function readAlbumNote(env, now = Date.now()) {
  try {
    const n = await programsKV(env).get(ALBUM_NOTE_KEY, { type: "json" });
    return n && Number(n.at) > now - ALBUM_NOTE_MS ? n : null;
  } catch {
    return null;
  }
}

// A preset as the note keeps it: a WiiM's own key, 1 to 12, and its name.
function backIn(b) {
  const n = Number(b?.btn);
  return Number.isInteger(n) && n >= 1 && n <= 12 ? { btn: n, name: clip(b.name, 80) } : null;
}

// WRITE IT DOWN, from the start's own read-back (`st`, Spotify's player
// playing the album on the speaker): no call to Spotify. `backOf` answers the
// preset that played there before ({ btn, name }), asked only now that the
// album plays; without one, the album started again keeps the way back it
// had. An album by Various Artists has no artist to play more of. Never a
// reason a start fails: a note that cannot be kept is no note.
export async function noteAlbumStart(env, st, deviceName, backOf = null) {
  try {
    // The album that plays is the context; its name as the playing song
    // carries it, which is the name the speaker will hold at the end.
    const al = st?.item?.album;
    const uri = String(st?.context?.uri ?? ""), name = clip(al?.name, 200);
    if (!ALBUM_URI.test(uri) || !name || !deviceName) return null;
    const lead = al.artists?.[0] ?? st.item.artists?.[0] ?? null;
    const artist = ARTIST_URI.test(String(lead?.uri ?? "")) && clip(lead.name, 120) && !/^various artists$/i.test(clip(lead.name, 120))
      ? { uri: lead.uri, name: clip(lead.name, 120) } : null;
    let back = null;
    if (backOf) { try { back = backIn(await backOf()); } catch { back = null; } }
    if (!back) {
      const prev = await readAlbumNote(env);
      if (prev?.album?.uri === uri && foldName(prev.device) === foldName(deviceName)) back = backIn(prev.back);
    }
    const note = { at: Date.now(), device: deviceName, album: { uri, name }, ...(artist ? { artist } : {}), ...(back ? { back } : {}) };
    await programsKV(env).put(ALBUM_NOTE_KEY, JSON.stringify(note), { expirationTtl: ALBUM_NOTE_MS / 1000 });
    return note;
  } catch {
    return null;
  }
}

// A speaker stopped on a Spotify song it holds as an album's (or a bare
// song's): the helper names a playlist when the song is a playlist's.
const stoppedOffList = (r) => !!r && (r.state === "pause" || r.state === "stop")
  && /^spotify/i.test(String(r.source ?? "")) && !r.playlist;
// Whether the note is worth reading at all: some speaker reads that way.
export const albumMayHaveEnded = (lan) => Object.values(lan?.speakers ?? {}).some(stoppedOffList);

// THE NOTE AS A QUIET HOUSE MAY OFFER IT, against the helper's reading
// (`lan`: { speakers, hands }): the speaker the note names, one the pages may
// name, stopped on Spotify on a song of that album and of no playlist. More
// by the artist only where the house plays at once (PLAY_NOW "on", playnow.js
// playNowMode, read here so a look compiles no more); the way back only where
// the helper can press a key.
export function albumAfter(env, note, lan) {
  const uri = String(note?.album?.uri ?? ""), name = clip(note?.album?.name, 200);
  if (!ALBUM_URI.test(uri) || !name || !note.device) return null;
  const hit = Object.entries(lan?.speakers ?? {}).find(([n]) => foldName(n) === foldName(note.device));
  if (!hit || !stoppedOffList(hit[1]) || foldName(hit[1].album) !== foldName(name)) return null;
  let rooms = [];
  try { rooms = parseRoomDevices(env); } catch { rooms = []; }
  if (!rooms.includes(hit[0])) return null;
  const artist = env?.PLAY_NOW === "on" && ARTIST_URI.test(String(note.artist?.uri ?? "")) && clip(note.artist.name, 120)
    ? { uri: note.artist.uri, name: clip(note.artist.name, 120) } : null;
  const back = lan?.hands ? backIn(note.back) : null;
  return { device: hit[0], album: { uri, name }, ...(artist ? { artist } : {}), ...(back ? { back } : {}) };
}
