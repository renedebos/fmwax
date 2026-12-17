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

export function spotifyCatalog(call) {
  return {
    name: "spotify",
    label: "Spotify",
    batch: PAGE,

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
      const raw = page.items ?? [];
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

    // One request per track, never `GET /tracks?ids=`: that answers a bare 403
    // under February 2026 Development Mode — the same featureless Forbidden
    // the renamed playlist endpoints give, and just as easy to misread as a
    // scope problem. Measured 2026-08-28.
    track(id) {
      return call("GET", `/tracks/${id}`);
    },

    async search(query, limit) {
      const res = await call("GET", "/search", {
        params: { q: query, type: "track", limit },
      });
      return res.tracks?.items ?? [];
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
    // date, its ℗ line, its label where Spotify still sends one (the February
    // 2026 Development Mode changes took `label` away) — with the first fifty
    // tracks. Single albums only: the several-albums call was withdrawn then.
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
  const url = String(ref ?? "").match(/^https?:\/\/open\.spotify\.com\/playlist\/([A-Za-z0-9]+)/);
  if (url) return url[1];
  return /^[A-Za-z0-9]{22}$/.test(ref) ? ref : null;
}
