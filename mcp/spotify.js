// Spotify as a catalog — see catalog.js for what each verb owes.
//
// `call(method, path, { params, body })` is the Worker's transport: token,
// subrequest budget and the point-of-no-return flag all live there, so this
// file is only the endpoints and the shapes. The shapes are Spotify's own,
// which is why most verbs here pass the answer through; the few that do not
// are the places the Web API changed underneath this project — noted inline,
// because each one cost an afternoon.

import { playlistName } from "./catalog.js";

// What the house asks Spotify for at sign-in: the terminal's login
// (install/login.js) and the app's Reconnect (spotify-login.js) read this one
// list. A token carries the scopes it was minted with, so a scope added later
// is a fresh login, never a setting — which is how `cover` answered 403 for
// two days in August.
export const SPOTIFY_SCOPES = [
  "user-read-private",
  "user-read-playback-state",
  "user-modify-playback-state",
  "user-read-currently-playing",
  "user-read-recently-played",
  "playlist-read-private",
  "playlist-modify-private",
  "playlist-modify-public",
  "ugc-image-upload",
].join(" ");

const PAGE = 100;
// The most ids Spotify takes in one several-of-them call (its reference,
// read 2026-12-19).
export const TRACKS_MOST = 100;
export const ALBUMS_MOST = 20;

async function several(call, path, field, ids, most) {
  const out = [];
  for (let i = 0; i < ids.length; i += most) {
    const chunk = ids.slice(i, i + most);
    const res = await call("GET", path, { params: { ids: chunk.join(",") } });
    const got = res?.[field];
    if (!Array.isArray(got) || got.length !== chunk.length) {
      const err = new Error(`GET ${path} answered ${Array.isArray(got) ? got.length : "no"} ${field} for ${chunk.length} ids`);
      err.shape = true;
      throw err;
    }
    out.push(...got.map((x) => x ?? null));
  }
  return out;
}

export function spotifyCatalog(call) {
  return {
    name: "spotify",
    label: "Spotify",
    batch: PAGE,
    tracksMost: TRACKS_MOST,

    playlistId: playlistIdFrom,
    trackUri: (id) => `spotify:track:${id}`,
    trackId(uri) {
      const m = String(uri ?? "").match(/^spotify:track:([A-Za-z0-9]+)$/);
      return m ? m[1] : null;
    },

    async playlist(id) {
      const pl = await call("GET", `/playlists/${id}`, {
        params: { fields: "id,name,description,images,external_urls" },
      });
      return {
        id: pl.id ?? id, name: pl.name ?? null, description: pl.description ?? "",
        images: pl.images ?? [], url: pl.external_urls?.spotify ?? null,
      };
    },

    // Dev Mode nests the track under `item` where the old /tracks endpoint used
    // `track`; accept either so a future rename back does not silently return
    // a list of nulls.
    async items(id, cursor) {
      const offset = Number(cursor ?? 0);
      const page = await call("GET", `/playlists/${id}/items`, {
        params: { limit: PAGE, offset },
      });
      // An answer with no list in it is not an empty playlist (2026-12-24: it
      // was read as one, and the backup before a rewrite was then empty).
      if (!Array.isArray(page?.items)) throw new Error(`GET /playlists/${id}/items answered with no list of songs`);
      const raw = page.items;
      const tracks = raw.map((it) => it?.item || it?.track || null);
      const total = page.total ?? null;
      // Trust `total` over a short page: a page containing a null is still full.
      const done = total !== null
        ? offset + raw.length >= total
        : raw.length < PAGE;
      return { tracks, total, next: done || !raw.length ? null : offset + raw.length };
    },

    async myPlaylists(cursor) {
      const offset = Number(cursor ?? 0);
      const page = await call("GET", "/me/playlists", { params: { limit: 50, offset } });
      const items = (page.items ?? []).filter(Boolean);
      const playlists = items.map((pl) => ({
        id: pl.id, name: pl.name, description: pl.description ?? "",
      }));
      return { playlists, next: items.length < 50 ? null : offset + 50 };
    },

    async replaceItems(id, uris) {
      await call("PUT", `/playlists/${id}/items`, { body: { uris } });
    },

    async appendItems(id, uris) {
      await call("POST", `/playlists/${id}/items`, { body: { uris } });
    },

    async describe(id, text) {
      await call("PUT", `/playlists/${id}`, { body: { description: String(text ?? "") } });
    },

    async rename(id, name) {
      await call("PUT", `/playlists/${id}`, { body: { name: playlistName(name) } });
    },

    // A bare base64 JPEG, 256 KB cap on the encoded payload, answers 202.
    // Needs the ugc-image-upload scope, which the Worker's login asks for.
    async cover(id, jpegBase64) {
      await call("PUT", `/playlists/${id}/images`,
        { raw: { body: jpegBase64, contentType: "image/jpeg" } });
    },

    // POST /me/playlists, not /users/{id}/playlists — the latter was removed
    // in the Feb 2026 Development Mode migration. See mcp/README.md.
    async createPlaylist({ name, description, public: isPublic = true, signal }) {
      const pl = await call("POST", "/me/playlists", {
        signal,
        body: {
          name, public: isPublic,
          ...(description ? { description: String(description) } : {}),
        },
      });
      return {
        id: pl.id, name: pl.name ?? name, description: pl.description ?? "",
        images: pl.images ?? [], url: pl.external_urls?.spotify ?? null,
      };
    },

    // TAKE A PLAYLIST OUT OF THE ACCOUNT'S LIBRARY (2026-11-14, listen.js: a
    // Shelf page's own playlist goes when its page does). Spotify has no
    // delete: it leaves the library and the profile, and a link somebody
    // already holds still opens it. By /me/library since 2026-12-16: the old
    // DELETE /playlists/<id>/followers, which answered 200 on 2026-11-14,
    // answered 403 that day, and the new one 200 on the same playlist.
    async unfollow(id) {
      await call("DELETE", "/me/library", { params: { uris: `spotify:playlist:${id}` } });
    },
    // And back into it (Favorites, favorites.js).
    async follow(id) {
      await call("PUT", "/me/library", { params: { uris: `spotify:playlist:${id}` } });
    },

    // FAVORITES (favorites.js, 2026-12-16): songs in at a place, and songs out.
    // Measured that day on a playlist made for it: `position` 0 is the top;
    // the removal takes every copy of a song and answers 200 for one that is
    // not there. A hundred songs a call.
    async insertItems(id, uris, position, signal) {
      await call("POST", `/playlists/${id}/items`, { body: { uris, position }, signal });
    },
    async removeItems(id, uris, signal) {
      await call("DELETE", `/playlists/${id}/items`, { body: { items: uris.map((uri) => ({ uri })) }, signal });
    },
    // The playlist's songs with the day each was put there, and only what the
    // Favorites page draws: a sixth of the whole answer, on the same terms.
    async dated(id, cursor) {
      const offset = Number(cursor ?? 0);
      const page = await call("GET", `/playlists/${id}/items`, { params: { limit: PAGE, offset,
        fields: "total,items(added_at,item(uri,name,duration_ms,external_ids,artists(name),album(name,uri,total_tracks,images)))" } });
      const items = page.items ?? [];
      return { items, next: items.length && offset + items.length < (page.total ?? 0) ? offset + items.length : null };
    },

    // One track. Until December 2026 this was the only way: `GET /tracks?ids=`
    // answered a bare 403 under February 2026 Development Mode (measured
    // 2026-08-28). Kept as the way back when `tracks` below is refused.
    track(id) {
      return call("GET", `/tracks/${id}`);
    },

    // SEVERAL TRACKS IN ONE CALL (2026-12-19). Spotify's December 2026 changes
    // gave `GET /tracks?ids=` back to an app like the house's. Measured that
    // day: 200, the tracks in the order asked, and null in the place of an id
    // Spotify does not know. A hundred ids a call, Spotify's own most. An
    // answer that is not one entry per id is refused whole, so a caller never
    // reads one track as another.
    async tracks(ids) {
      return several(call, "/tracks", "tracks", ids, TRACKS_MOST);
    },

    // SEVERAL ALBUMS IN ONE CALL, back the same day, twenty ids a call. These
    // are whole albums, the only shape that carries `label`: the album inside
    // a track or a search result has none (measured 2026-12-19).
    async albums(ids) {
      return several(call, "/albums", "albums", ids, ALBUMS_MOST);
    },

    // `best` (2026-12-19) asks for Spotify's own one best match, new in
    // December 2026 (`best_match=true`, the same single call): when it names
    // a track that one comes back first, marked `best_match`. Without `best`
    // the answer is as it always was, which the recording finder relies on.
    async search(query, limit, { best = false } = {}) {
      const res = await call("GET", "/search", {
        params: { q: query, type: "track", limit, ...(best ? { best_match: "true" } : {}) },
      });
      const items = res.tracks?.items ?? [];
      const top = best ? res.best_match?.items?.[0] : null;
      if (!top?.uri || (top.type && top.type !== "track")) return items;
      return [{ ...top, best_match: true }, ...items.filter((t) => t?.uri !== top.uri)]
        .slice(0, Math.max(Number(limit) || 0, items.length, 1));
    },

    // ARTISTS, ALBUMS AND TRACKS IN ONE CALL (MC-47, play now; playnow.js).
    // Measured 2026-11-18 under Development Mode (tasks/mc47-play-now.md,
    // stage 0): 200 every time, ten of each, a median of 0.8 s. An artist
    // carries only its name, id and pictures (no popularity, no genres), a
    // track no popularity, so what kind of ask it was is read from how the
    // three lists agree, never from fame.
    async searchAll(query, limit = 10) {
      const res = await call("GET", "/search", {
        params: { q: query, type: "artist,album,track", limit },
      });
      return {
        artists: (res.artists?.items ?? []).filter(Boolean),
        albums: (res.albums?.items ?? []).filter(Boolean),
        tracks: (res.tracks?.items ?? []).filter(Boolean),
      };
    },

    async byIsrc(isrc) {
      const res = await call("GET", "/search", {
        params: { q: `isrc:${isrc}`, type: "track", limit: 10 },
      });
      return res.tracks?.items ?? [];
    },

    // THE ALBUM'S OWN TRACK LIST (the recording finder, MC-41 stage 0,
    // 2026-11-12; recordings.js). A classical work is complete and in order
    // only as the album lists it: a search gives ten tracks at most, from any
    // album, in any order (the trial returned four of Mahler's five
    // movements). One call is the album as Spotify gives it — its type, its
    // date, its ℗ line, its label (taken away by the February 2026 Development
    // Mode changes, back in December 2026) — with the first fifty tracks.
    album(id) {
      return call("GET", `/albums/${id}`);
    },
    // More of a long album's tracks, from `offset`: a box set of a hundred.
    async albumTracks(id, offset, limit = 50) {
      const page = await call("GET", `/albums/${id}/tracks`, { params: { limit, offset } });
      return { tracks: page.items ?? [], total: page.total ?? null };
    },
  };
}

export function playlistIdFrom(ref) {
  const uri = String(ref ?? "").match(/^spotify:playlist:([A-Za-z0-9]+)$/);
  if (uri) return uri[1];
  const url = String(ref ?? "").match(/^https?:\/\/open\.spotify\.com\/(?:intl-[a-z]{2,3}(?:-[a-z]{2,4})?\/)?playlist\/([A-Za-z0-9]+)/i);
  if (url) return url[1];
  return /^[A-Za-z0-9]{22}$/.test(ref) ? ref : null;
}
