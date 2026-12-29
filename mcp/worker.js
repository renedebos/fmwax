/**
 * music-control MCP server — Spotify curation and Connect playback, over HTTP.
 *
 * The point of this server is `play_uris`: it accepts an explicit, ordered list
 * of track URIs that Claude chose. Spotify's own engine is popularity-weighted
 * and cannot express "skip the hits" or "the 1971-73 material", so the curation
 * happens in the model and Spotify is only the catalog and the speaker.
 *
 * Transport: MCP Streamable HTTP (JSON-RPC 2.0 over POST). No dependencies.
 */

import { favTap } from "./favorites.js";
import { houseDay } from "./voice.js";
import { ARCHIVE_WINDOW, STATION_KEY, stationWindow } from "./archive.js";
import {
  endlessAssign, endlessBar, endlessJobs, endlessLaneTakeover, endlessLeft, endlessLoad,
  endlessReport, endlessSlots, endlessStartFresh, endlessTrim,
  endlessUpdate, endlessWatch, laneLock, laneUnlock, parseEndless, playEndless, tabState,
} from "./endless.js";
import {
  anyLiveGuest, askDay, atWords, destinationFor, djPlaces, djSlotsExist, findDj,
  guestFor, guestForPlaylistId, guestHolders, house, houseClockWords, legacyAliasFor,
  liveGuests, loadedWords, parseButtons, presetOnFile, sinceWords,
} from "./house.js";
import { pickFor } from "./now.js";
import {
  listSnapshots, replacePlaylistSafely, snapKey, snapshotPlaylist, undoToSnapshot,
} from "./playlists.js";
import { parseRoomDevices } from "./room.js";
import { ringFailedAgain } from "./asks.js";
import { handleRequest } from "./routes.js";
import { LOOK_PATH, answerLook } from "./looks.js";
import {
  THROTTLE_KEY, cachedAccess, keptTokens, refusedAccess, deviceDisplayName, flushKvTally, flushSpotifyTally,
  getAccessToken, parseAliases, placeOf, reachableDj, resolveDevice, setService,
  stampThrottle, throttledUntil,
} from "./services.js";
import {
  flashFor, pickCover, pickImage, programCatalog, shelfUnplaceable, trackRecord,
} from "./shelf.js";
import {
  PROGRAM_TOOLS, TOOLS, TOOL_META, VOICE_TOOLS, toolsWithMeta, voiceFunctions, writerKindFor,
} from "./toollist.js";
import { callTool } from "./tools.js";
import { refireWaiting } from "./writes.js";
import { SETTINGS_KEEP_MS, houseClaimed, withSettings } from "./settings.js";
import { stopwatch, withTimings } from "./timing.js";
import { tabletDoor } from "./tablet.js";

// A FORM SENT FROM THE PAGE (the review, 2026-11-19; programs.js
// SUBMIT_GUARD). The house's pages send their own forms, so a press that
// fails can be said in place. A page's script cannot read where a redirect
// goes, so for those requests (marked by the page) the "go here next" is
// handed over as an address, with everything else the answer carried (a
// cookie for the speaker picked). Any other request gets its redirect as ever.
function inPage(request, res) {
  if (request.method !== "POST" || request.headers.get("x-fmwax-page") !== "1" || res.status !== 303) return res;
  const headers = new Headers(res.headers);
  const to = headers.get("location");
  headers.delete("location");
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("cache-control", "no-store");
  return new Response(JSON.stringify({ to }), { status: 200, headers });
}

// The request claim ledger's class must be exported from the entry module or
// the Durable Object binding has nothing to instantiate. The Worker's own use
// of it arrives with the request pipe; the export alone costs nothing.
export { StationLedger } from "./station.js";
// And the house's settings (MC-31, settings.js), for the same reason.
export { HouseSettings } from "./settings.js";

// Internals reached by mcp/test/*.test.js. Workers only ever loads the default
// export, so this costs the deployed server nothing — and the alternative is
// leaving the destructive-write path, which exists specifically to survive
// failures, tested only by hand against live playlists.
export const __test = {
  favTap,
  getAccessToken,
  // A fresh isolate, for the token tests: nothing cached in memory.
  forgetAccessTokens: () => { for (const m of [cachedAccess, keptTokens, refusedAccess]) for (const k of Object.keys(m)) delete m[k]; },
  pickFor, callTool, snapshotPlaylist, replacePlaylistSafely,
  listSnapshots, snapKey, resolveDevice, pickCover, pickImage,
  undoToSnapshot, deviceDisplayName, house, parseButtons, findDj, parseAliases,
  reachableDj, shelfUnplaceable,
  stationWindow, STATION_KEY, ARCHIVE_WINDOW,
  guestFor, guestForPlaylistId, legacyAliasFor, anyLiveGuest, flashFor, refireWaiting,
  setService, destinationFor, placeOf, liveGuests,
  houseClockWords, sinceWords, loadedWords, atWords, askDay, guestHolders, djPlaces, djSlotsExist,
  trackRecord, writerKindFor, PROGRAM_TOOLS, programCatalog,
  VOICE_TOOLS, voiceFunctions, parseRoomDevices, tabState,
  endlessBar, endlessStartFresh, houseDay, endlessAssign,
  endlessLaneTakeover, endlessLoad, endlessUpdate, endlessSlots, presetOnFile, playEndless, laneLock, laneUnlock, endlessTrim,
  THROTTLE_KEY, stampThrottle, throttledUntil,
  endlessWatch, endlessReport, parseEndless, endlessLeft, endlessJobs,
  TOOLS, TOOL_META, toolsWithMeta,
};

export default {
  // The counter wraps every request rather than living inside it: there are
  // dozens of return points below and a tally flushed at only some of them
  // would under-report exactly the paths that matter.
  async fetch(request, env, ctx) {
    // One tally per request, on a COPY of env: an isolate serves many requests
    // at once and a shared Map would mix them together.
    // And one stopwatch (timing.js, MC-37), which the owner's pages answer
    // with as a Server-Timing header.
    const watch = stopwatch();
    env = { ...env, __kvTally: new Map(), __spotifyTally: new Map(), __watch: watch };
    // The notes nobody waits for (later, services.js): each on waitUntil the
    // moment it is made, so one from work that outlives the answer is kept too.
    const after = [];
    if (ctx?.waitUntil) {
      env.__after = (work) => {
        const done = Promise.resolve(work).catch(() => {});
        after.push(done);
        ctx.waitUntil(done);
      };
    }
    try {
      // The house's settings from its own store (MC-31, settings.js), the
      // vars underneath, once the house is claimed (before that the store is
      // left for the claim to place). Not for the health check and the faces,
      // which read no setting. The tallies ride along: the copy keeps the
      // same Maps.
      const path = new URL(request.url).pathname;
      // The music pages and their 30-second check take a copy of the
      // settings up to a few seconds old (MC-37 step C); the setup pages, the
      // Spotify sign-in, the connectors and every write read the store.
      const kept = request.method === "GET" && /^\/(buttons|notes)\//.test(path) && !/^\/buttons\/[^/]+\/spotify(\/|$)/.test(path);
      // The stylesheet (MC-37 step D) reads no setting either.
      const bare = path === "/health" || /^\/app\.[0-9a-f]{8}\.css$/.test(path);
      // The same pages ask the ledger for the same thing once (station.js).
      if (kept) env.__once = new Map();
      if (!bare && await houseClaimed(env)) env = await withSettings(env, ctx, kept ? { keepMs: SETTINGS_KEEP_MS } : undefined);
      watch.lap("settings");
      // A LOOK (looks.js): the now bar's and the TV's, every few seconds,
      // answered without routes.js's one large request function.
      const look = LOOK_PATH.exec(path);
      if (look) return withTimings(inPage(request, await answerLook(request, env, new URL(request.url), look)), watch, path);
      // THE TABLET DOOR (tablet.js): leaves the tablet look's cookie and opens the TV's page.
      const door = tabletDoor(request, env, new URL(request.url));
      if (door) return door;
      return withTimings(inPage(request, await handleRequest(request, env, ctx)), watch, path);
    } finally {
      // After the response, never in front of it. A counter that adds latency
      // to a page load has bought the wrong thing.
      // The notes first: what they read and wrote is counted with the rest.
      const flush = (async () => {
        while (after.length) await Promise.all(after.splice(0));
        await Promise.all([flushKvTally(env), flushSpotifyTally(env)]);
      })();
      if (ctx?.waitUntil) ctx.waitUntil(flush);
      else await flush;
    }
  },
  // The schedule: the endless DJ's watch (MC-22), every ten minutes. Every
  // call counted like any other.
  async scheduled(controller, env) {
    env = { ...env, __kvTally: new Map(), __spotifyTally: new Map() };
    const at = controller?.scheduledTime ?? Date.now();
    try {
      // The settings store only once the house is claimed (claim.js): it is
      // placed near its first caller, and the cron, run from anywhere, must
      // not be that caller.
      if (await houseClaimed(env)) env = await withSettings(env, null);
      await endlessWatch(env, at);
      // And a doorbell that failed is rung again (asks.js).
      await ringFailedAgain(env);
    } finally {
      await Promise.all([flushKvTally(env), flushSpotifyTally(env)]);
    }
  },
};
