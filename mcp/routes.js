// THE PAGES AND THEIR ROUTES: handleRequest, every URL the house serves.
// Split out of worker.js on 2026-09-26 (consolidation).
import { RULES_MD } from "./rules.js";
import {
  APP_CSS, APP_CSS_PATH, TEMPLATE_VERSION, clock, renderProgram, standfirst, renderLibrary, renderReading, renderRoom,
  PAUSED_WORDS, renderDjRoom, tuneForm, renderRefusal, renderSpeakersNow, shutWords, helperKeyWords, renderUse, renderRules, renderSay, renderSpotify,
  renderReadings, renderDeck, renderTalk, plural, waitWords, serviceLink, sameName, renderWhichDj, renderSetup,
} from "./programs.js";
import { DJ_ASKS, GLANCE, GLANCE_NOW, WHICH, WHICH_NEEDS, WHICH_SCRIPTS } from "./djs.js";
import { STARTER_DJS, starterUris } from "./starters.js";
import {
  talkMinutes, TALK_MINUTES_CHOICES, TALK_MINUTES_NEW, BEAT_MS, IDLE_CLOSE_MS, VOICE_CENTS_PER_MINUTE, VOICE_MODEL, backendModel,
  handsFree, talkEagerness, STANDBY_CENTS_PER_MINUTE, STANDBY_IDLE_S, STANDBY_VAD, HANDSFREE_QUIET_MS, TV_MIC_GAIN,
  houseDay, houseTz, originCheck, contentTypeCheck, capFrom, CAP_RE, mintCap, parseToolCall,
  speakerRule, canonicalDevice, voicePrompt, backendPrompt,
} from "./voice.js";
import { iconBytes } from "./icons.js";
import { githubRepo, updateFacts, versionLine } from "./updates.js";
import { MADE_KEYS, choosePageSetting, choosePageSettings, claimedInStore, giveHouseKey, houseClaimed, noteSeen, noteToolFetch, readSeen, readToolList, renewHouseKey, toolClient } from "./settings.js";
import { claimHouse, cookieToken, ensureClaimMark, ensureHouseKeys, helperPairCheck, helperPairCode, helperPairFirst, isOwner, newRecoveryCode, ownerCookie, ownerState, phoneCode, phoneSignIn, recoverOwner, sameSecret, SETUP_KEY_MIN, setupOpen, signOutOthers } from "./claim.js";
import { setupChecklist, zoneValid } from "./checklist.js";
import { checkHouse, makeBackup, restoreBackup } from "./backup.js";
import { READ_ENVELOPE, READ_ACTION, CONTROL_PORT, CONTROL_PATH } from "./keymap.js";
import { askByVoice, asksToStart, fileAsk, logArgs, startExtra } from "./asks.js";
import { askSet } from "./setwords.js";
import {
  station, stationStub, fingerprintUris, putRequestRecord,
  getRequestRecord,
} from "./station.js";
import {
  STATION_GATE, STATION_KEY, archiveClock, archiveStreamUrl, loadArchive, readStation,
  stationWindow,
} from "./archive.js";
import {
  deckLane, endlessAfterSkip, endlessAssign, endlessBar, endlessJson, endlessLoad, endlessLogRows, endlessNoStart, endlessOnDeck, endlessOnPage,
  endlessOwed, endlessPageSteer, endlessPresets, endlessSlots, endlessStartFresh,
  endlessUpdate, forgetPreset, houseDjRoom, MAX_HOUSE_DJS, parseEndless, playEndless, readNoStart, retiredKey,
  nextPressWords, sleptThrough, startsOn, tabOwed, tabState, talkEndless, talkOn, toSaveKey, vibeHourWords,
  waiting, NO_CURATOR, noCuratorWords, nudgeWatch, nudgeOnPlay,
} from "./endless.js";
import {
  askDay, askedTag, atWords, djPlaces, djSlotsExist, findDj, guestAlias,
  GUEST_ASK_WINDOW_MS, guestAsks, guestFor, guestForPlaylistId, guestHolders, laneKeyLine, ownPresetKeys, requestKeyLines, guestLabel, helperKeyFlash, house,
  houseClockWords, liveGuests, loadedWords, newestOn, parseButtons, pastTheList, playableKeys, presetFlash,
  presetOnFile, ownKeyName, ownPresetRows, programDj, rulesFacts, shelfFor, sinceWords, speakerPresetFor, transportFlash, unseenWords,
} from "./house.js";
import { SERVER_INFO, handleRpc, requestVersion, rpcError } from "./mcp.js";
import { workWaiting } from "./waiting.js";
import { curatorKind, hourlySeen, noteCheckIn, sendWorkEvent, workSubscriptions } from "./curator-events.js";
import { WATCH_FACTS, firstSet, helperSaw, setupFacts } from "./setup-watch.js";
import {
  PAUSE_NOTE_KEY, PAUSE_NOTE_MS, configuredPlaylistId,
  dropPauseNote, helperCommand, helperGot, helperKeyFor, helperPause, helperPress, helperView, helperViewOf, housePlayer,
  lanOnGuest, listLink, nowAnswer,
  otherRooms, parseHelperReading, pauseNoteBeside, pausedFor, pickCheap, pickCookie, pickFor,
  playingFromFor, readPauseNote, roomPlaying, shelfQueueFor, shelfTidalKey, speakerFor,
  speakerKind, sameStation, stationKey,
} from "./now.js";
import { startPlaylistOnDevice, startUrisOnDevice } from "./playback.js";
import { SNAP_KEY, pooled, undoToSnapshot } from "./playlists.js";
import {
  ARCHIVE_DJ, ITEMS_TTL_MS, READING_MAX_BYTES, ROOM_ARCHIVE_TILE, ROOM_NEW_PROGRAM_MS,
  catalogAvailable, driftOf, fallbackDevice, keepReading, parseM3uEntries, parseRoomDevices, parseSpeakers,
  readReadings, readTiles, readingWords, readingsShown, roomRoster, speakerSlug, tileFor, wiimNames,
  writeTiles,
  foldName, homeAddress, parseReceivers,
} from "./room.js";
import {
  PLAYER_DEADLINE_MS, PLAYER_PENDING, WALL_PLAYER_WAIT_MS, catalogFor,
  houseCatalogNames, kvJson, kvMany, kvOps, minutesLeft, playerState, playlistItems, programsKV, reachableDj,
  askService, deviceDisplayName, nameDevice, resolveDevice, spotify, spotifyCalls,
  subrequest, throttledUntil, tokensKV, totalDuration, withBudget, curatorQuietSince, curatorSeenAt, stampCurator, spotifyLogin,
  CURATOR_SEEN_KEY, fold,
} from "./services.js";
import { CALLBACK_PATH, callbackUrl, finishLogin, startLogin } from "./spotify-login.js";
import {
  flashFor, listProgramSummaries, moveTo, pickImage, playedFlash, programBaseUrl,
  playShelfSet, programCatalog, programSpotifyUris, shelfElsewhere, shelfFilter, shelfFilterQs, shelfFind, shelfState,
} from "./shelf.js";
import { VOICE_TOOLS, VOICE_WRITERS, askDjOn, listStamp, voiceFunctions, voiceWriterCall, writerKindFor } from "./toollist.js";
import { callTool } from "./tools.js";
import { TUNING_SETTING, dialsOf, tuneDials, tuningFromForm, tuningOf, tuningSummary, tuningWith } from "./tuning.js";
import { activateProgram, emitRequestEvent, fireRoutine } from "./writes.js";
import { aboutStop, aboutView, askLink, assistantOf } from "./about.js";
import { LISTEN_CALLS, dropListen, listenId, listenable, makeListen, removeListen } from "./listen.js";
import { inTvApp, renderTv, tvAnswer, tvFlashWords, tvReadSig, tvSong } from "./tv.js";
import { renderTvAbout, renderTvCode, renderTvReading, renderTvReadingArtist, renderTvDj, renderTvDjs, renderTvFavorites, renderTvNotes, renderTvPiece, renderTvRead, renderTvShelf, renderTvTalk, renderTvTune } from "./tvpages.js";
import { songFacts, wikiMore } from "./musicbrainz.js";
import { geniusForTv, geniusSong } from "./genius.js";
import { THIN, mainTextOf, songExtra } from "./songextra.js";
import { guardianId, guardianOn, guardianPiece, readMore, readName } from "./readmore.js";
import { ALSO_MAX, FIND_SAY, fileFind, fileMore, findAsked, findItem, findLine, findOn, findSlugOk, findState, moreOf } from "./readfind.js";
import { hiddenSet, pieceKey, pieceKeyOk, readingAct, readingCount, readingIndex, readingPiece, readingView, unhidden } from "./readindex.js";
import { qrSvg } from "./qr.js";
import { TV_NOT_CAUGHT, tvIntent, tvLine } from "./tvsay.js";
import { TV_DJ_COOKIE, cookieOf, tvDjAct, tvDjClear, tvDjCookie, tvDjFacts, tvDjList, tvDjSettings } from "./tvdj.js";
import { ARCHIVE } from "./archive-identity.js";
import { ALEXA_BODY_MAX, alexaBox, alexaDoor, alexaHeard, alexaPlayNow } from "./alexa.js";
import { playNowMode } from "./playnow.js";
import { fallenToLossy, liftFallen } from "./lossless.js";
import { favList, favMend, favPlay, favTap, favsHere, justPlayed } from "./favorites.js";
import { favPlayedWords, renderFavorites, renderJustPlayed } from "./favpages.js";
import { logPlays, playsFile, playsStats, tidalHeard } from "./plays.js";
// The Requests playlist's first songs (the setup page's maker, below): Green
// Onions (Booker T. & the M.G.'s), Lovely Day (Bill Withers) and Roxette
// (Dr. Feelgood), by their Spotify ids, checked 2026-11-09.
export const STARTER_SONGS = ["spotify:track:4fQMGlCawbTkH9yPPZ49kP", "spotify:track:0bRXwKfigvpKZUurwqAlEh",
  "spotify:track:7zC4pfRgOHd0ueckJs5vjR"];
import { sayExamples } from "./alexa-say.js";
import { alexaAct, alexaActs } from "./alexa-act.js";
import { talkMove, talkOwnKey, talkPressPreset, talkTransport, talkWiims } from "./talk-press.js";
import { albumOn, moveOn, pauseNoted, pauseOn, playAgainOn, skipOn } from "./transport.js";

// A song's web pieces as the pages show them: without the ones the owner
// removed, its own by their place (`ix`), another song's (`also`) as kept.
const findShown = (find, hidden) => {
  if (!find) return find;
  const also = (find.also ?? []).filter((it) => !hidden.has(pieceKey("web", it))).slice(0, ALSO_MAX);
  // Only another song's pieces, and every one removed: nothing to show.
  if (find.state === "also" && !also.length) return null;
  const { also: _all, ...rest } = find;
  return { ...rest, ...(find.items ? { items: unhidden(find.items, "web", hidden) } : {}), ...(also.length ? { also } : {}) };
};
const findLined = (find) => (!find ? find : { ...find,
  ...(find.items ? { items: find.items.map((it) => ({ ...it, line: findLine(it) })) } : {}),
  ...(find.also ? { also: find.also.map((it) => ({ ...it, line: findLine(it) })) } : {}) });

// Deliberately 404, never 401. A 401 tells an MCP client "authenticate with me",
// which sends claude.ai off to OAuth discovery and dynamic client registration
// against a sign-in service this server does not have. 404 says "nothing here",
// so the client connects unauthenticated to the one URL that does work — the one
// carrying the secret in its path. It also stops a wrong guess confirming that
// the endpoint exists.
export function notFound() {
  return new Response("not found", { status: 404 });
}

// A body read with a CEILING (Codex, MC15BCD-9Q4): content-length first,
// then the stream up to the limit, refused past it — so a large body is
// never held whole before being cut. null means too large.
export async function readBounded(request, max) {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > max) return null;
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      try { await reader.cancel(); } catch { /* already gone */ }
      return null;
    }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let off = 0;
  for (const c of chunks) { all.set(c, off); off += c.byteLength; }
  return new TextDecoder().decode(all);
}

// A SPOTIFY PAUSE, WRITTEN DOWN (MC-21): `pauseNoted`, in transport.js
// since MC-38 stage 3, with the bar's other verbs.

// What a Talk call started on its speaker (2026-10-10): the starts, a resume,
// an endless DJ that took or is being made there, the archive the helper
// pressed. Anything else chose no speaker.
const TALK_ENDLESS_STARTS = new Set(["started", "carry-on", "own-preset", "already", "making", "next"]);
// The home helper's Remove, back from its 303 (2026-10-21).
const HELPER_REMOVED_SAID = {
  removing: "The helper is taking itself off that computer. This page says Not connected once it has gone.",
  "helper-off": "No helper is connected right now, so nothing was removed. Turn its computer on and try again, or remove it on that computer (below).",
  timeout: "The helper did not answer. Try again in a minute.",
  "not-installed": "That helper was set up by hand, not by the install command, so it cannot remove itself. Remove it on its computer.",
  failed: "That did not work. Try again in a minute.",
};
function talkStarted(name, args, out) {
  if (name === "play_playlist" || name === "play_program") return true;
  if (name === "playback_control") return args?.action === "resume";
  if (name === "play_endless") return out?.started === true || (TALK_ENDLESS_STARTS.has(out?.status) && (!out?.start || out.start === "ok" || out.start === "sent"));
  if (name === "play_archive") return out?.started === true;
  if (name === "play_now") return out?.started === true;
  return false;
}
// What a caught error may say back to Talk's page (2026-10-25, CodeQL on the
// public copy): a refusal the house wrote (an Error, said aloud by the desk)
// as written; a fault in the code (a TypeError and its kin) or anything
// thrown that is not an Error, only that something went wrong. The log
// keeps the detail either way.
const FAULTS = [TypeError, ReferenceError, SyntaxError, RangeError, EvalError, URIError];
export function talkErrorWords(err) {
  if (err instanceof Error && !FAULTS.some((F) => err instanceof F)) return String(err.message).slice(0, 2000);
  return "Something went wrong in the house. Try again in a moment.";
}
// The archive preset, for Talk's prompts (2026-10-10), or null in a house
// without one.
// Its WiiMs are where the home helper can start it.
const talkArchive = (env) => (house(env).archive?.btn
  ? { btn: house(env).archive.btn, wiims: parseSpeakers(env).map((b) => b.name) } : null);

// A SONG'S FACTS, NOT WITHOUT END (the review, 2026-11-19). Each new song
// asked of the TV's About door is two lookups outside and two KV writes, and
// the door took any title: five hundred made-up ones would use a free
// house's thousand writes for the day. A room changes song about twenty
// times an hour; ninety lookups an hour, counted where this code runs, is
// far above that and far below harm. Past it the page gets the song without
// its facts, and asks again later.
const SONG_LOOKUPS_AN_HOUR = 90;
const songLookups = { hour: 0, n: 0 };
export function songLookupAllowed(now = Date.now()) {
  const hour = Math.floor(now / 3_600_000);
  if (songLookups.hour !== hour) { songLookups.hour = hour; songLookups.n = 0; }
  songLookups.n += 1;
  return songLookups.n <= SONG_LOOKUPS_AN_HOUR;
}

// A SONG'S FACTS, GENIUS AND EXTRA, as About this song shows them: the TV's
// song door and the phone's About view alike (the phone since 2026-12-13,
// the owner: "Is the Wikipedia section ... not available on the phone?").
// The caller counts the lookup (songLookupAllowed). Kept by the house: a
// song asked by either is not asked again by the other.
async function songInfo(env, { isrc = "", ms = 0, title = "", artist = "", album = "" }) {
  const t = String(title).slice(0, 300), a = String(artist).slice(0, 200);
  const [facts, genius] = await Promise.all([
    songFacts(env, isrc, ms, { title: t, artist: a, album: String(album).slice(0, 200) }).catch(() => null),
    t && a ? geniusSong(env, { title: t, artist: a }).then(geniusForTv).catch(() => null) : null,
  ]);
  // Little said of the song itself: Last.fm's words on it and the
  // artist's story are added (songextra.js, 2026-11-20). After the
  // facts, never beside them: both ask MusicBrainz, a call a second.
  let extra = null;
  if (t && a && mainTextOf(facts, genius).length < THIN) {
    try { extra = await songExtra(env, { title: t, artist: a }); } catch { extra = null; }
  }
  return { facts, genius, extra };
}

// THE SHELF'S READING, AS A PAGE ASKS FOR IT (readindex.js), the phone's and
// the TV's alike: `dj` (a DJ key, "none" or all), `a` (an artist), `q` (a
// search, the phone's). Names for the DJs, lines for the pieces, and for each
// artist a summary ("4 pieces · 2 interviews · your search") and a second
// line: who else played them, or the song searched and when.
async function readingPage(env, params) {
  const dj = /^(none|[a-z0-9-]{1,60})$/.exec(params.get("dj") ?? "")?.[0] ?? "";
  const ak = /^[a-z0-9]{1,80}$/.exec(params.get("a") ?? "")?.[0] ?? "";
  const q = String(params.get("q") ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  const djName = (k) => findDj(env, k)?.name ?? k;
  let ix = { artists: [], n: 0, unreadable: true };
  try { ix = await readingIndex(env); } catch { /* said as unreadable */ }
  const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };
  const day = (at) => houseClockWords(env, at)?.day ?? "today";
  const dress = (a) => {
    const blocks = a.blocks.map((b) => ({ ...b, items: b.items.map((it) => {
      const g = (b.source === "kept" ? it.from : b.source) === "guardian";
      const words = g ? [it.kind, "The Guardian", it.year, it.min ? `${it.min} min` : ""].filter(Boolean).join(" · ") : findLine(it);
      return { ...it, from: g ? "guardian" : "web", line: words + (it.kept ? " · kept" : ""),
        href: g ? `https://www.theguardian.com/${it.id}` : it.url, host: g ? "theguardian.com" : hostOf(it.url) };
    }) }));
    const all = blocks.flatMap((b) => b.items);
    const talks = all.filter((it) => String(it.kind ?? "").toLowerCase() === "interview").length;
    const from = [all.some((it) => it.from === "web") ? "your search" : "", all.some((it) => it.from === "guardian") ? "The Guardian" : ""].filter(Boolean).join(" and ");
    const others = dj && dj !== "none" ? a.djs.filter((d) => d !== dj) : [];
    const newest = blocks.find((b) => b.source === "web");
    const sub = others.length ? `Also played by ${others.map(djName).join(" and ")}`
      : [!dj ? (a.djs.length ? a.djs.map(djName).join(" and ") : "Not from a DJ") : "", newest ? `${newest.song || "A song"} · ${day(newest.at)}` : ""].filter(Boolean).join(" · ");
    return { ...a, blocks, summary: [`${a.pieces} piece${a.pieces === 1 ? "" : "s"}`, talks ? `${talks} interview${talks === 1 ? "" : "s"}` : "", from].filter(Boolean).join(" · "), sub };
  };
  if (ak) {
    const a = ix.artists.find((x) => x.key === ak);
    if (!a) return { dj, missing: true };
    // Where each song's search stands for Find more: one look at the jobs waiting.
    const asked = a.blocks.some((b) => b.source === "web") && findOn(env) ? await findAsked(env) : new Set();
    const art = dress(a);
    return { dj, djName, n: ix.n, artist: { ...art, blocks: art.blocks.map((b) => (b.source === "web" && b.slug
      ? { ...b, more: moreOf(env, { held: b.held, none_at: b.none_at, asked: asked.has(b.slug) }) } : b)) } };
  }
  const v = readingView(ix, { dj, q });
  return { dj, q, djName, n: ix.n, unreadable: ix.unreadable, view: { ...v, artists: v.artists.map(dress) } };
}

export async function handleRequest(request, env, ctx) {
    const url = new URL(request.url);

    // www is a second Custom Domain, and it exists only so that typing it does
    // not dead-end. It redirects rather than serving: one canonical host keeps
    // every link that goes out matching the ones PROGRAM_BASE_URL builds, and a
    // programme reachable at two addresses is a programme that gets forwarded
    // at both. Keyed on the exact hostname, www. and the house's own
    // (PROGRAM_BASE_URL's), so the workers.dev host — which preset 6 and the
    // connector name — is untouched.
    const ownHost = (() => { try { return new URL(env.PROGRAM_BASE_URL).hostname; } catch { return null; } })();
    if (ownHost && url.hostname === `www.${ownHost}`) {
      url.hostname = ownHost;
      return Response.redirect(url.toString(), 301);
    }

    // A SETUP ADDRESS TYPED WITH A SLASH AT THE END (the first Windows
    // laptop, 2026-10-21: "/setup/" answered "not found"): sent to the same
    // page without it. A link's #key goes along; the browser keeps it.
    if ((request.method === "GET" || request.method === "HEAD") && /^\/setup(\/[a-z-]+)*\/$/.test(url.pathname)) {
      url.pathname = url.pathname.replace(/\/+$/, "");
      return Response.redirect(url.toString(), 301);
    }

    if (url.pathname === "/health") {
      return Response.json({ ok: true, server: SERVER_INFO });
    }
    // THE BARE ADDRESS OF A NEW HOUSE goes to its setup page (the onboarding
    // review, 2026-11-09): Cloudflare's build log ends with the house's
    // address, and a newcomer who opened it met a "not found" on a house that
    // had just deployed. Only until the house is claimed: after that, and on
    // a house with no setup door, the bare address is the usual 404, so a
    // visitor to it learns nothing (the first deploy sent the owner's own
    // claimed house's address to /setup).
    if (url.pathname === "/" && request.method === "GET" && setupOpen(env) && !(await houseClaimed(env))) {
      return new Response(null, { status: 302, headers: { location: "/setup", "cache-control": "no-store" } });
    }

    // THE HOME HELPER'S DOOR (MC-25). Its own secret, never MCP_SECRET; no
    // secret configured, no door (the same 404 as a wrong guess). It takes a
    // reading and stores it; it answers nothing about the house.
    if (url.pathname === "/helper/reading") {
      const bearer = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
      if (!env.HELPER_SECRET || !sameSecret(bearer, env.HELPER_SECRET)) return new Response("not found", { status: 404 });
      if (request.method !== "POST") return new Response("method not allowed", { status: 405 });
      let body = null;
      try { body = await request.json(); } catch { body = null; }
      const speakers = parseHelperReading(env, body);
      if (!speakers) return Response.json({ ok: false, code: "no-speakers" }, { status: 400 });
      // A SET THAT FELL TO 320 (lossless.js, 2026-11-20): the reading before
      // this one says whether a song or its bitrate has just changed; the
      // marks go in with the reading, the look and the press come after the
      // helper has its answer.
      const now = Date.now();
      let fallen = { marks: null, look: [] }, before = null;
      try {
        before = (await station(env, "helper-get", {}, { unbudgeted: true }))?.doc ?? null;
        fallen = fallenToLossy(before, speakers, now);
      } catch { /* no watch this time */ }
      await station(env, "helper-put", { doc: { at: now, speakers, ...(fallen.marks ? { marks: fallen.marks } : {}) } });
      // THE SONGS PLAYED (plays.js): a Tidal song on a WiiM, once it is 30
      // seconds in. Spotify's come from Spotify's own history (the watch).
      try {
        const heard = tidalHeard(before, speakers, now);
        if (heard.length) {
          const kept = logPlays(env, heard).catch(() => null);
          if (ctx?.waitUntil) ctx.waitUntil(kept); else await kept;
        }
      } catch { /* a lost line is a lost line */ }
      if (fallen.look.length) {
        const lifts = Promise.all(fallen.look.map((one) => liftFallen(env, one, now))).catch(() => {});
        if (ctx?.waitUntil) ctx.waitUntil(lifts); else await lifts;
      }
      // A WiiM playing an endless preset the watch has not seen: it looks on
      // its next run (endless.js nudgeOnPlay).
      try { await nudgeOnPlay(env, speakers); } catch { /* the half-hourly look finds it */ }
      return Response.json({ ok: true, speakers: Object.keys(speakers) });
    }
    // ITS PRESET READINGS (MC-25): the table the helper read from a speaker
    // (GetKeyMapping, a read), kept exactly as the phone's shortcut's is.
    const helperPresets = url.pathname.match(/^\/helper\/presets\/([a-z0-9-]{1,40})$/);
    if (helperPresets) {
      const bearer = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
      if (!env.HELPER_SECRET || !sameSecret(bearer, env.HELPER_SECRET)) return new Response("not found", { status: 404 });
      if (request.method !== "POST") return new Response("method not allowed", { status: 405 });
      const box = parseSpeakers(env).find((sp) => sp.slug === helperPresets[1]);
      if (!box) return Response.json({ ok: false, code: "no-speaker" }, { status: 404 });
      const text = await request.text().catch(() => "");
      if (text.length > READING_MAX_BYTES) return Response.json({ ok: false, code: "too-big" }, { status: 413 });
      const kept = await keepReading(env, box, text, "helper");
      return Response.json(kept.ok ? { ok: true, presets: kept.presets.length } : { ok: false, code: kept.bad ? "bad" : "not-kept" },
        { status: kept.ok ? 200 : kept.bad ? 400 : 500 });
    }
    // HOUSE RADIO, THE ALEXA DOOR (MC-38, alexa.js). Its own secret in the
    // address, matched whole; no secret set, no door (the same 404 as a wrong
    // guess). Stage 1: it says back what it heard and does nothing else.
    if (url.pathname.startsWith("/alexa/")) {
      if (!env.ALEXA_SECRET || !sameSecret(url.pathname, `/alexa/${env.ALEXA_SECRET}`)) return notFound();
      const raw = request.method === "POST" ? await readBounded(request, ALEXA_BODY_MAX) : "";
      return alexaDoor(request, env, raw, Date.now(), ctx);
    }
    // ITS WIIMS (MC-31 stage 5, 2026-10-19: the helper for other houses). GET:
    // the WiiMs this house names and the addresses it knows (the owner's
    // house: its file's), so a helper needs no file of its own. POST: a
    // door-made house learns them from its helper, which found them on the
    // home network: the names chosen at setup, when there are any, matched
    // by the WiiMs' own names. The owner's house keeps its file's.
    if (url.pathname === "/helper/speakers") {
      const bearer = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
      if (!env.HELPER_SECRET || !sameSecret(bearer, env.HELPER_SECRET)) return new Response("not found", { status: 404 });
      const learns = setupOpen(env);
      if (request.method === "GET") {
        return Response.json({ ok: true, names: wiimNames(env), learns,
          speakers: Object.fromEntries(parseSpeakers(env).map((b) => [b.name, b.ip])),
          // And the receiver behind a WiiM, for its volume (2026-11-19).
          receivers: parseReceivers(env) }, { headers: { "cache-control": "no-store" } });
      }
      if (request.method !== "POST") return new Response("method not allowed", { status: 405 });
      if (!learns) return Response.json({ ok: false, code: "from-file" }, { status: 409 });
      let body = null;
      try { body = await request.json(); } catch { body = null; }
      // Who was asked for at setup, never the last learned list, so a WiiM can
      // be learned again at a new address.
      const wanted = wiimNames({ ...env, WIIM_SPEAKERS: undefined });
      const given = body?.speakers && typeof body.speakers === "object" && !Array.isArray(body.speakers) ? body.speakers : {};
      const kept = {};
      for (const [n, ip] of Object.entries(given).slice(0, 8)) {
        if (typeof n !== "string" || !n.trim() || n.length > 60 || !homeAddress(ip)) continue;
        const name = wanted.length ? wanted.find((w) => fold(w) === fold(n)) : n.trim();
        if (name) kept[name] = ip;
      }
      if (!Object.keys(kept).length) return Response.json({ ok: false, code: "no-speakers", wanted }, { status: 400 });
      await choosePageSetting(env, "WIIM_SPEAKERS", JSON.stringify(kept));
      return Response.json({ ok: true, speakers: kept });
    }
    // WHETHER THE HOUSE SEES ITS LINE (2026-09-24, 22:30): the helper asks
    // once a minute and reconnects when the answer is no, whatever its own
    // socket believes. The same secret; it says nothing else about the house.
    if (url.pathname === "/helper/status") {
      const bearer = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
      if (!env.HELPER_SECRET || !sameSecret(bearer, env.HELPER_SECRET)) return new Response("not found", { status: 404 });
      let hands = false, read = null;
      try {
        const h = await station(env, "helper-get", {});
        hands = !!h?.hands;
        // AND WHAT IT LAST READ (MC-31 stage 5; Codex, 2026-10-19: a line is
        // not a WiiM read): when, and each WiiM's state, for the installer.
        if (h?.doc?.at) read = { at: h.doc.at, speakers: Object.fromEntries(Object.entries(h.doc.speakers ?? {}).map(([n, r]) => [n, r?.state ?? null])) };
      } catch { hands = false; }
      return Response.json({ ok: true, hands, ...(read ? { read } : {}) });
    }
    // THE PAIRING (the first Windows laptop, 2026-10-21): the code in the
    // setup page's command, traded for the helper's key by the install. A
    // house set up on its page only (the owner's keeps its key by hand).
    if (url.pathname === "/helper/pair") {
      if (!setupOpen(env) || !env.HELPER_SECRET) return notFound();
      if (request.method !== "POST") return new Response("method not allowed", { status: 405 });
      let body = null;
      try { body = await request.json(); } catch { body = null; }
      // Once only (the locks review, 2026-10-25): a code copied from a
      // terminal's history, or sent twice, gives the key the first time.
      let said = await helperPairCheck(env.HELPER_SECRET, body?.code);
      if (said === "ok" && !(await helperPairFirst(env, body.code))) said = "used";
      return said === "ok"
        ? Response.json({ ok: true, key: env.HELPER_SECRET }, { headers: { "cache-control": "no-store" } })
        : Response.json({ ok: false, code: said }, { status: said === "expired" || said === "used" ? 410 : 403, headers: { "cache-control": "no-store" } });
    }
    // A HELPER TAKEN AWAY (2026-10-21): its remover says so, and the house
    // forgets what it last read, so no page goes on saying "helper off" for
    // a helper that is gone, and the setup page offers it again.
    if (url.pathname === "/helper/forget") {
      const bearer = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
      if (!env.HELPER_SECRET || !sameSecret(bearer, env.HELPER_SECRET)) return new Response("not found", { status: 404 });
      if (request.method !== "POST") return new Response("method not allowed", { status: 405 });
      await station(env, "helper-forget", {});
      return Response.json({ ok: true });
    }
    // Its line for commands (stage 2): the same secret, then the upgrade goes
    // to the ledger, which holds the socket.
    if (url.pathname === "/helper/socket") {
      const bearer = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
      if (!env.HELPER_SECRET || !sameSecret(bearer, env.HELPER_SECRET)) return new Response("not found", { status: 404 });
      if (request.headers.get("upgrade") !== "websocket") return new Response("upgrade required", { status: 426 });
      return stationStub(env).fetch(request);
    }

    // A playlist file for the WiiM, deliberately OUTSIDE the secret path.
    //
    // The Worker has no LAN route to the speaker, so it can never tell the WiiM
    // to play something. The speaker has to do the fetching, which means this
    // must be reachable with no header the WiiM cannot send — and a preset can
    // then hold this URL forever while what it serves is rewritten underneath.
    // Same pointer trick as a Spotify playlist, one layer lower down.
    //
    // The id is the only thing guarding it, and it guards very little: every
    // URL inside is already public on the archive's site. Treat it as unlisted, not
    // secret.

    // THE APP ICON (MC-14): three sizes, public — an icon is not a secret —
    // served from memory (icons.js), so no asset binding and a cache the
    // phone can keep.
    const icon = url.pathname.match(/^\/(icon-192\.png|icon-512\.png|apple-touch-icon\.png)$/);
    if (icon) {
      if (request.method !== "GET" && request.method !== "HEAD") {
        return new Response("icons answer GET only\n", { status: 405 });
      }
      return new Response(request.method === "HEAD" ? null : iconBytes(icon[1]), {
        headers: { "content-type": "image/png", "cache-control": "public, max-age=86400" },
      });
    }
    // THE APP'S STYLESHEET (MC-37 step D): public, as the icons are; its name
    // carries its contents, so a phone keeps it for a year and a deploy that
    // changes a rule gives it a new name. An older name gets today's rules,
    // kept for no time, so a page that asks for it is never left bare.
    if (/^\/app\.[0-9a-f]{8}\.css$/.test(url.pathname)) {
      if (request.method !== "GET" && request.method !== "HEAD") return new Response("styles answer GET only\n", { status: 405 });
      return new Response(request.method === "HEAD" ? null : APP_CSS, {
        headers: { "content-type": "text/css; charset=utf-8", "x-content-type-options": "nosniff",
          "cache-control": url.pathname === APP_CSS_PATH ? "public, max-age=31536000, immutable" : "no-cache" },
      });
    }
    const m3u = url.pathname.match(/^\/archive\/([A-Za-z0-9_-]{1,64})\.m3u$/);
    if (m3u) {
      // A ROTATING SET, if one is parked on this key: the speaker's own re-read
      // is what turns the page. Ahead of the stored file, and falling back to
      // it, so a house that has never parked a set is untouched.
      const station = await readStation(env, m3u[1]);
      if (station) {
        const now = Date.now();
        const win = stationWindow(station, now);
        let served = "";
        try {
          const { byRef } = await loadArchive(env, null);
          const takes = win.refs.map((r) => byRef.get(r)).filter(Boolean);
          if (takes.length) {
            served = "#EXTM3U\n" + takes.map((t) =>
              `#EXTINF:${t.seconds ?? 0},${t.artist} - ${t.song} (${t.venue}, ${t.date})\n` +
              archiveStreamUrl(env, t)).join("\n") + "\n";
            if (win.moved) {
              // The gate for the NEXT turn, measured from what was just served.
              // Written in the same put as the position, so the rotation costs
              // one KV write per turn and none per extra ask.
              const secs = takes.reduce((n, t) => n + (t.seconds ?? 0), 0);
              station.pos = win.pos;
              station.nextAt = now + Math.max(60, secs * STATION_GATE) * 1000;
            }
            // Every ask is stamped, moved or not — this is the measurement of
            // how often the device actually comes back, and it rides along
            // rather than costing a write of its own. Only below the top (the
            // deep review, 2026-10-31): at 40 the length stops changing, so
            // "every fourth" was every ask, on an address that needs no key.
            station.asks = [...(station.asks ?? []), now].slice(-40);
            if (win.moved || (station.asks.length < 40 && station.asks.length % 4 === 0)) {
              try { await tokensKV(env).put(STATION_KEY(m3u[1]), JSON.stringify(station)); }
              catch { /* the window repeats rather than skipping: safe either way */ }
            }
          }
        } catch { /* falls through to the stored file below */ }
        if (served) {
          return new Response(served, {
            headers: {
              "content-type": "audio/x-mpegurl; charset=utf-8",
              "cache-control": "no-store",
            },
          });
        }
      }
      const body = await tokensKV(env).get(`m3u:${m3u[1]}`);
      if (!body) return new Response("no such playlist", { status: 404 });
      return new Response(body, {
        headers: {
          "content-type": "audio/x-mpegurl; charset=utf-8",
          // The whole point is that the contents change under a fixed URL, so
          // nothing here may be cached. A stale copy is a button that plays
          // last week's set and looks like it is working.
          "cache-control": "no-store",
        },
      });
    }

    // A program's article. Unlisted rather than secret, and for a different
    // reason from /archive and /voice above: those are public because a dumb
    // speaker has to fetch them and cannot send a header. A browser can send
    // headers. This one is public so the URL is a thing you can bookmark, text
    // yourself, or send to someone, with no login and no credential in it.
    //
    // What guards it is that the slug carries random characters and there is no
    // index route — /programs and /programs/ fall through to the gate below and
    // 404. list_programs stays behind the secret.
    const prog = url.pathname.match(/^\/programs\/([a-z0-9-]{1,64})$/);
    if (prog) {
      const rec = await env.PROGRAMS?.get(`program:${prog[1]}`, { type: "json" });
      if (!rec) {
        // KV caches a negative lookup at the edge for up to a minute, so
        // opening a link a second early poisons it and refreshing does not
        // help. Say what to do, and do not let this response be cached on top.
        return new Response(
          "No program here.\n\nIf this was just published, wait a minute and " +
          "refresh — it takes that long to reach every location.\n",
          { status: 404, headers: { "content-type": "text/plain; charset=utf-8",
                                    "cache-control": "no-store" } });
      }
      // Is this still the program on the DJ's playlist? One KV read, and
      // deliberately NOT a Spotify call: this route is public and
      // unauthenticated, so a page view must never spend the account's
      // subrequest budget or reach for its token. Whoever finds the URL would
      // otherwise be able to make this Worker talk to Spotify by refreshing.
      let onAir = false;
      try {
        onAir = !!rec.playlistId &&
          (await env.PROGRAMS.get(`current:${rec.playlistId}`)) === rec.slug;
      } catch {
        // The listen link is an extra. A KV hiccup must not cost the article.
      }

      // The record is immutable; the template is NOT. A year-long immutable
      // cache would mean an improved page never reaches anything already
      // published, which is most of the reason the Worker owns the markup.
      //
      // `onAir` is part of the tag because it is the one thing on this page
      // that changes without the record or the template changing. Without it a
      // cached copy would keep offering a listen link for a set that has since
      // been replaced.
      // A revision rewrites the record under the same slug (2026-09-07), so
      // the count of them is part of the tag too — or a browser holding the
      // tag would 304 its way back to the pre-revision page forever.
      const revs = Array.isArray(rec.revisions) ? rec.revisions.length : 0;
      // And the page's own playlist (listen.js, 2026-11-14): made after the
      // page was, so a browser holding the earlier tag must get the page
      // again, with its link.
      const etag = `W/"${prog[1]}-${TEMPLATE_VERSION}${revs ? `-r${revs}` : ""}${onAir ? "-live" : ""}${listenId(rec) ? "-own" : ""}"`;
      if (request.headers.get("if-none-match") === etag) {
        return new Response(null, { status: 304, headers: { etag } });
      }
      return new Response(renderProgram(rec, { onAir }), {
        headers: {
          "content-type": "text/html; charset=utf-8",
          // no-cache, not max-age: the listen link's truth changes when a
          // button is rewritten, and being wrong quietly is the one failure
          // this link was built to avoid. The ETag keeps revalidation at 304.
          "cache-control": "no-cache",
          etag,
          "x-content-type-options": "nosniff",
          "referrer-policy": "no-referrer",
          // Unlisted only works while it stays unindexed, and one leaked
          // referer is enough.
          "x-robots-tag": "noindex, nofollow",
          "content-security-policy":
            "default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; " +
            "font-src https://fonts.gstatic.com; img-src 'none'; form-action 'none'; " +
            "base-uri 'none'; frame-ancestors 'none'",
        },
      });
    }

    // The shelf: one page listing every program, at one bookmarkable URL.
    //
    // A program page is unlisted because its slug is unguessable. That does not
    // survive an index — an index IS the list of everything — so this route
    // carries its own key and is compared whole, like MCP_SECRET below. It is
    // still a weaker secret than that one — it reaches this shelf and nothing
    // else of the account — but it is no longer read-only: the chooser below
    // activates a program, so whoever holds this link can change what the
    // button plays. Bounded on purpose. It can only ever put one of the
    // writer's OWN published programs onto their OWN button, the previous
    // contents are backed up like any other write, and restore_playlist undoes
    // it. The worst it does is play the owner their own music.
    // Nothing links here from a program page, so sharing one program still
    // shares exactly one program — and a program page never gets a control.
    // /notes is the Shelf's address. The old /library prefix was removed on
    // 2026-10-18 at the owner's word, with the other old addresses.
    // ---------------------------------------------------------- the buttons
    // Reasoning for the shared key, the token-spend deviation and the caches is
    // on the helpers above. Same 404 discipline as the notes page: the key is
    // the only thing that stays a bare "not found"; past it, say what happened.
    // Inline script on these pages runs under a per-response nonce. The
    // header below used to name no script-src at all, so `default-src 'none'`
    // blocked EVERY inline script on the live house from the day the wall
    // shipped — Rearrange, the submit guard, the haptics, the sentence that
    // leaves the URL — while the suite reads markup and the browser runs
    // opened a file with no header, so neither saw it. Found 2026-09-05 by
    // serving the rendered page under the real header, after the owner
    // could not make Rearrange do anything on the phone. The Rearrange chip
    // was even VISIBLE without script: `.wall .chip` sets display, and an
    // author display beats the UA's [hidden].
    const nonce = crypto.randomUUID().replace(/-/g, "");
    const roomHeaders = {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
      "x-robots-tag": "noindex, nofollow",
      "content-security-policy":
        // 'self' for the app's stylesheet (MC-37 step D).
        "default-src 'none'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
        "font-src https://fonts.gstatic.com; " +
        // 'self' is the house's own address.
        // The services' hosts stay for the shelf rows' sleeves, which are the
        // programmes' pictures and not the writers': album art on i.scdn.co,
        // uploaded playlist covers on *.spotifycdn.com (a shelf row can still
        // name one), and everything of Tidal's from its one host.
        // data: for the CSS masks that draw the chevrons (the reviews,
        // 2026-10-09: "How this works" had lost its arrow to this header).
        "img-src 'self' data: https://i.scdn.co https://*.spotifycdn.com https://resources.tidal.com; " +
        // The web-app manifest (MC-14), which a phone fetches on Add to Home
        // Screen; connect-src is the pages' own fetches and nothing else.
        `manifest-src 'self'; script-src 'nonce-${nonce}'; connect-src 'self'; ` +
        "form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
    };
    // Every room page goes out through here so the nonce on the header and
    // the nonce on the tags cannot come apart. The renderers write bare
    // <script> tags; nothing else on these pages is one.
    // AN ANSWER FOR THE TV PAGE through a short-lived note, never in its
    // address (tvsay.js keeps voice answers the same way): `vx`, a press's
    // answer, keeps the buttons on screen with the tile in hand (`k`).
    const tvAnswerNote = async (envX, said, roomName, btn = null) => {
      const id = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
      try { await programsKV(envX).put(`tvsaid:${id}`, JSON.stringify({ heard: "", said: String(said).slice(0, 400) }), { expirationTtl: 900 }); } catch { /* the page then says nothing */ }
      const q = [roomName ? `room=${encodeURIComponent(speakerSlug(roomName))}` : "", btn ? `k=${btn}` : "", `vx=${id}`].filter(Boolean).join("&");
      return new Response(null, { status: 303, headers: { location: `/buttons/${envX.PROGRAM_LIBRARY_KEY}/tv?${q}`, "cache-control": "no-store" } });
    };
    const roomPage = (html, init = {}) => new Response(
      html.replaceAll("<script>", `<script nonce="${nonce}">`),
      { ...init, headers: { ...roomHeaders, ...(init.headers ?? {}) } });
    // A page, not a line of text: the sentence was always right, but a bare
    // text/plain answer inside the in-app browser is a dead end (see
    // tasks/done/ux-audit-buttons.md). Only reached past the key check, so the way
    // home can name the key; the wrong-key 404 above stays bare on purpose.
    const roomRefuse = (status, why) => roomPage(
      renderRefusal({ why, back: env.PROGRAM_LIBRARY_KEY ? `/buttons/${env.PROGRAM_LIBRARY_KEY}` : null }),
      { status, headers: { "cache-control": "no-store" } });
    // THE SETUP DOOR (MC-31, step 3, claim.js): a new house is claimed here
    // with its setup key. No SETUP_KEY, no door (the owner's house, set up
    // from its files): the same 404 as a wrong guess. The forms are the
    // page's own; a post from anywhere else is refused.
    if (url.pathname === "/setup" || url.pathname === "/setup/claim" || url.pathname === "/setup/recover" ||
      url.pathname === "/setup/speaker" || url.pathname === "/setup/timezone" || url.pathname === "/setup/code" ||
      url.pathname === "/setup/spotify-app" || url.pathname === "/setup/app" || url.pathname === "/setup/helper" || url.pathname === "/setup/helper/remove" ||
      url.pathname === "/setup/rooms" || url.pathname === "/setup/backup" ||
      url.pathname === "/setup/restore" || url.pathname === "/setup/check" || url.pathname === "/setup/name" || url.pathname === "/setup/identify" ||
      url.pathname === "/setup/requests" || url.pathname === "/setup/curator" || url.pathname === "/setup/curator/wake" ||
      url.pathname === "/setup/curator/use" || url.pathname === "/setup/status" || url.pathname === "/setup/keys" || url.pathname === "/setup/updates" ||
      url.pathname === "/setup/updates/on" || url.pathname === "/setup/endless" || url.pathname === "/setup/dj-preset" || url.pathname === "/setup/talk" || url.pathname === "/setup/saved" ||
      url.pathname === "/setup/phone" || url.pathname === "/setup/in") {
      // A SETUP KEY TOO SHORT (MC-34): the Deploy button's form takes any
      // password, and one under 24 characters keeps the door shut. Said
      // here, with the way out, rather than a bare 404 on a new house.
      if (!setupOpen(env) && env.HOUSE && typeof env.SETUP_KEY === "string" && env.SETUP_KEY.trim()) {
        return roomPage(renderRefusal({ why: `This house's setup key is shorter than ${SETUP_KEY_MIN} characters, the least a setup key ` +
          "may be, so the setup page stays shut. In Cloudflare, open Workers, this house, Settings, " +
          "Variables and Secrets: set SETUP_KEY again, longer, and come back here." }), { status: 503, headers: { "cache-control": "no-store" } });
      }
      if (!setupOpen(env)) return notFound();
      // same-origin, not the room pages' no-referrer: under no-referrer a
      // browser sends "Origin: null" with a form's POST, and the check below
      // refused the owner's own phone (2026-10-17, the first sign-in).
      const setupPage = (args, status = 200, token = null) => roomPage(renderSetup(args), {
        status, headers: { "cache-control": "no-store", "referrer-policy": "same-origin",
          ...(token ? { "set-cookie": ownerCookie(token) } : {}) },
      });
      // An unclaimed house's store is left for the claim to place (Codex,
      // 2026-10-17): a visitor to /setup, or a recovery tried there, sees the
      // claim form without anything being asked of it. Only a browser that
      // carries an owner's sign-in asks the store whether the house still has
      // that owner when its mark is gone (a store made again, 2026-10-19).
      const claimed = (await houseClaimed(env)) || (!!cookieToken(request) && await claimedInStore(env));
      if (url.pathname === "/setup") {
        if (request.method !== "GET") return new Response("method not allowed", { status: 405 });
        if (!claimed) return setupPage({ state: "open" });
        const s = await ownerState(env, request);
        if (!s.claimed) return setupPage({ state: "open" });
        if (!s.owner) return setupPage({ state: "owned" });
        await ensureClaimMark(env, s.claimed_at);
        // THE HOUSE'S OWN ADDRESS (MC-34 1a): where no file sets one (a house
        // from the Deploy button), the address its owner opens this page at,
        // kept for the links that go out and the cron that writes them; a new
        // domain is learned the first time the owner comes in by it. A file's
        // address always wins, and a page copy of it is dropped.
        const fileBase = (env.__vars ?? {}).PROGRAM_BASE_URL ?? null;
        const pageBase = (env.__page ?? {}).PROGRAM_BASE_URL ?? null;
        if (fileBase ? pageBase : pageBase !== url.origin) {
          try { await choosePageSetting(env, "PROGRAM_BASE_URL", fileBase ?? url.origin); env = { ...env, PROGRAM_BASE_URL: fileBase ?? url.origin }; }
          catch { /* the next visit tries again */ }
        }
        // The house's own keys, if the claim's making of them was lost: made
        // now, and read on the next look.
        if (MADE_KEYS.some((n) => !env[n])) await ensureHouseKeys(env);
        const base = env.PROGRAM_LIBRARY_KEY ? `/buttons/${env.PROGRAM_LIBRARY_KEY}` : null;
        const said = url.searchParams.get("signed") === "1" ? "Signed in on this browser."
          : url.searchParams.get("saved") === "speaker" ? `${env.DEFAULT_DEVICE} is the default speaker now.`
          : url.searchParams.get("saved") === "timezone" ? `The house's time zone is ${env.HOUSE_TZ} now.`
          : url.searchParams.get("saved") === "spotify-app" ? "The Spotify app is kept. Next: sign in to Spotify."
          : url.searchParams.get("saved") === "restore" ? "The backup is back: the settings and keys it held are the house's now."
          : url.searchParams.get("spotify") ? String(url.searchParams.get("spotify")).slice(0, 300) : null;
        return setupPage({ state: "yours", checklist: await setupChecklist(env, s, { base, origin: url.origin }), flash: said });
      }
      // An unclaimed house's other setup pages send a visitor to the claim
      // (Codex, 2026-10-17): nothing asks the house's store before the claim
      // places it.
      if (!claimed && url.pathname !== "/setup/claim" && url.pathname !== "/setup/recover") {
        // The phone's page comes with a code in its fragment, and a browser
        // carries a fragment over a redirect that names none: /setup would
        // then take the code for a setup key (the review, 2026-12-08). An
        // empty fragment of our own stops that.
        return Response.redirect(new URL(url.pathname === "/setup/in" ? "/setup#" : "/setup", url).toString(), 303);
      }
      // THE FIRST SETTING CHOSEN ON THE PAGE (stage 6): the default speaker,
      // from the house's rooms. The owner's only; anyone else is sent back.
      // The rooms the house has, never parseRoomDevices' stand-in "Pro Plus"
      // for a house with none (Codex, 2026-10-17): a new house offers only
      // what it knows of, and says when that is nothing.
      const setupRooms = () => [...new Set([...(env.ROOM_DEVICES ? parseRoomDevices(env) : []),
        ...(env.DEFAULT_DEVICE ? [env.DEFAULT_DEVICE] : [])])];
      const speakerChoice = () => ({ rooms: setupRooms(), current: env.DEFAULT_DEVICE ?? null,
        fileSays: (env.__vars ?? {}).DEFAULT_DEVICE ?? null,
        // The WiiM question: asked only of a house with no WiiM addresses.
        asksWiims: !parseSpeakers(env).length, wiims: env.WIIM_NAMES ? wiimNames(env) : null });
      // THE REQUESTS PRESET (the forum road, 2026-10-17; the owner: "can the
      // user pick a preset?" — yes, 1 suggested): a Spotify playlist the house
      // makes, kept as the house's Spotify guest on the number chosen.
      const requestsNow = () => {
        try { return parseButtons(env.BUTTONS).find((b) => b.guest && b.catalog === "spotify") ?? null; } catch { return null; }
      };
      // WAITS THE PAGE CAN SEE (setup-watch.js): the facts a waiting page
      // watches, the owner's only.
      if (url.pathname === "/setup/status" && request.method === "GET") {
        if (!(await isOwner(env, request))) return Response.json({ error: "not signed in" }, { status: 403, headers: { "cache-control": "no-store" } });
        const want = String(url.searchParams.get("w") ?? "").split(",").filter((k) => WATCH_FACTS.includes(k));
        return Response.json(await setupFacts(env, want), { headers: { "cache-control": "no-store" } });
      }
      if (url.pathname === "/setup/requests" && request.method === "GET") {
        if (!(await isOwner(env, request))) return Response.redirect(new URL("/setup", url).toString(), 303);
        return setupPage({ state: "requests", requests: { now: requestsNow(), ready: !!env.SPOTIFY_CLIENT_ID, speaker: env.DEFAULT_DEVICE || null },
          flash: url.searchParams.get("made") ? "Done: a playlist called Requests is in your Spotify account now, with a few songs in it. Three steps finish the preset, below." : null });
      }
      // THE CURATOR (the Endless step, part 1, 2026-10-17): its connector's
      // address, the routine's note, and the routine's id and token given
      // back here; then a wake to check it answers.
      const curatorInfo = async (said = null, open = false) => {
        const token = String(env.REQUEST_ROUTINE_TOKEN ?? "");
        const at = await programsKV(env).get(CURATOR_SEEN_KEY, { type: "json" }).then((r) => Number(r?.at) || null).catch(() => null);
        // The Work chat's hourly check, seen or not (finding 17, 2026-11-11).
        const hourly = curatorKind(env) === "chatgpt" ? await hourlySeen(env) : null;
        return { connector: env.AGENT_SECRET ? `${url.origin}/mcp/${env.AGENT_SECRET}` : null,
          hourly: hourly ? { at: hourly.at, fresh: hourly.fresh, words: atWords(houseClockWords(env, new Date(hourly.at).toISOString())) } : null,
          // The one curator the house rings (MC-31 6b): Claude's task or a
          // ChatGPT Work chat subscribed to its events.
          kind: curatorKind(env), subs: await workSubscriptions(env),
          routine: env.REQUEST_ROUTINE_ID ?? null, token: !!token,
          // Its start and end, as claude.ai shows it, so a paste is seen to
          // have been kept (the owner's rule, 2026-10-14).
          tokenHint: token.length > 32 ? `${token.slice(0, 21)}…${token.slice(-4)}` : null,
          tokenFromSecret: !!token && !(env.__keys ?? []).includes("REQUEST_ROUTINE_TOKEN"),
          seen: at ? atWords(houseClockWords(env, new Date(at).toISOString())) : null, seenAt: at || 0,
          // DJ presets made before the curator (MC-40) are endless once it
          // has checked in, and the guest DJ preset is the step left: said
          // here, once, with the rule that flips (an asked set goes on Requests).
          ...(() => {
            const c = parseEndless(env), mine = (c?.presets ?? []).some((p) => !p.lane), lane = (c?.presets ?? []).some((p) => p.lane);
            const handed = !!at && mine && !lane && endlessOnPage(env) && !waiting(env);
            return { next: !c?.presets?.length || handed ? "/setup/endless" : null,
              endlessNow: handed ? { requests: guestFor(env, "spotify")?.btn ?? null } : null,
              // The ChatGPT page's third step (the test house run, 2026-11-10).
              djPresets: (c?.presets ?? []).filter((p) => !p.lane && p.dj).map((p) => ({ btn: p.button, name: findDj(env, p.dj)?.name ?? p.dj })),
              presetsWait: waiting(env) };
          })(), said, open };
      };
      if (url.pathname === "/setup/curator" && request.method === "GET") {
        if (!(await isOwner(env, request))) return Response.redirect(new URL("/setup", url).toString(), 303);
        // Said next to the buttons, never only at the top of a page the
        // phone is scrolled down (the trial, 2026-10-17).
        // Claude's steps or ChatGPT's (MC-31 6b): the house's own choice
        // unless the page was asked for the other.
        const asked = url.searchParams.get("with");
        const view = asked === "chatgpt" || (asked !== "claude" && curatorKind(env) === "chatgpt") ? "chatgpt" : "claude";
        // When it was rung, for the page's clock (an hour at most: an old
        // link is not a wait).
        const rungAt = Number(url.searchParams.get("at")) || 0;
        const since = url.searchParams.get("woke") === "1" && rungAt > Date.now() - 3600e3 && rungAt <= Date.now() + 60e3 ? rungAt : null;
        const said = view === "chatgpt"
          // The three steps say what was saved and sent (the owner, the test
          // house run, 2026-11-10: "too busy"); only a test nobody heard is said.
          ? (url.searchParams.get("woke") === "0" ? "Nothing answered: no Work chat is listening. Open it and paste its first note again (in the steps below), so it subscribes." : null)
          : url.searchParams.get("saved") ? "Saved. Now wake it once, to check it answers."
          : url.searchParams.get("woke") === "1" ? "Rung. It wakes and checks in within a minute or two, and this page shows it when it does. No need to stay: the checklist's Curator row ticks too."
          : url.searchParams.get("woke") === "0" ? "The task did not answer the ring. Check its id; or make a new token (Edit the task, API, Regenerate) and paste it under Change the task or its token." : null;
        return setupPage({ state: "curator", curator: { ...(await curatorInfo(said, url.searchParams.get("woke") === "0")), view, since } });
      }
      // THE DJ PRESETS (the Endless step, part 2, 2026-10-17): a house DJ on
      // one number and the guest DJ on another (2 and 3 suggested), their
      // playlists made by the house, the endless DJs switched on, and the
      // house DJ's first set asked for at once.
      const endlessDjs = () => Object.values(house(env).djs).filter((d) => !d.archiveOnly && !d.needsWords && d.endless !== false)
        .map((d) => ({ key: d.key, name: d.name }));
      // The Requests preset's numbers: never offered for a DJ preset, and
      // said why (the trial, 2026-10-17).
      const requestsButtons = () => { try { return parseButtons(env.BUTTONS).map((b) => b.btn); } catch { return []; } };
      // Every number the house's own presets use (Codex, 2026-10-17: a
      // restored file's too), so a new one never lands on one of them.
      const housePresetNumbers = () => [...requestsButtons(), ...(parseEndless(env)?.presets ?? []).map((p) => p.button)];
      const endlessInfo = () => {
        const cfg = parseEndless(env);
        const lane = cfg?.presets?.find((p) => p.lane) ?? null;
        const own = cfg?.presets?.find((p) => !p.lane) ?? null;
        // Either curator (the practice install, 2026-10-19: a ChatGPT house
        // was told to set up the curator it had).
        // THE LANE'S STEP (MC-40): a house that made its DJ presets on their
        // own page has no guest DJ preset yet; this page adds it, once a
        // curator has really checked in (the presets no longer wait).
        const h = house(env);
        return { djs: endlessDjs(), made: !!cfg?.presets?.length, curator: !!curatorKind(env),
          needsLane: !!cfg?.presets?.length && !lane, waits: waiting(env), fromFile: !!cfg && !endlessOnPage(env),
          houseDjs: (cfg?.presets ?? []).filter((p) => !p.lane && p.dj).sort((a, b) => a.button - b.button)
            .map((p) => ({ btn: p.button, name: findDj(env, p.dj)?.name ?? p.dj })),
          taken: [...new Set([...(h.fixed ?? []), ...h.buttons].map((b) => b.btn).concat((cfg?.presets ?? []).map((p) => p.button)))],
          own: own ? { btn: own.button, name: findDj(env, own.dj)?.name ?? own.dj,
            href: env.PROGRAM_LIBRARY_KEY ? `/buttons/${env.PROGRAM_LIBRARY_KEY}/${own.dj}` : null } : null, lane: lane ? { btn: lane.button } : null,
          speaker: fallbackDevice(env) || null, requests: requestsButtons() };
      };
      // ADD A DJ PRESET (MC-40): the numbers the house has spoken for, each
      // with whose it is; the DJs who have a starter set and no preset yet;
      // and whether the house still waits for a curator.
      const djPresetInfo = async (justBtn = null, empty = false) => {
        const cfg = parseEndless(env);
        const fromFile = !!cfg && !endlessOnPage(env);
        const h = house(env);
        const taken = new Map();
        for (const b of [...(h.fixed ?? []), ...h.buttons]) taken.set(b.btn, b.guest ? "Requests" : (b.name ?? "in use"));
        for (const p of cfg?.presets ?? []) taken.set(p.button, p.lane ? "the guest DJ" : (findDj(env, p.dj)?.name ?? p.dj));
        const made = (cfg?.presets ?? []).filter((p) => !p.lane && p.dj).sort((a, b) => a.button - b.button)
          .map((p) => ({ btn: p.button, key: p.dj, name: findDj(env, p.dj)?.name ?? p.dj,
            href: env.PROGRAM_LIBRARY_KEY ? `/buttons/${env.PROGRAM_LIBRARY_KEY}/${p.dj}` : null }));
        const have = new Set(made.map((m) => m.key));
        const numbers = Array.from({ length: 12 }, (_, i) => ({ n: i + 1, taken: taken.get(i + 1) ?? null }));
        const just = justBtn != null ? made.find((m) => m.btn === justBtn) ?? null : null;
        return { fromFile, ready: !!env.SPOTIFY_CLIENT_ID, made, numbers,
          pick: numbers.find((x) => !x.taken && x.n >= 2)?.n ?? numbers.find((x) => !x.taken)?.n ?? null,
          djs: STARTER_DJS.map((k) => findDj(env, k)).filter((d) => d && !have.has(d.key)).map((d) => ({ key: d.key, name: d.name, summary: d.summary })),
          // No ENDLESS yet: it will wait unless a curator has checked in.
          waits: cfg ? waiting(env) : !(await curatorSeenAt(env)), just, empty };
      };
      // TALK, AN EXTRA (MC-40): the owner's own OpenAI key and the minutes
      // a day, on the setup page. A Worker secret of that name wins and is
      // shown as it is.
      const talkInfo = () => {
        const key = String(env.OPENAI_API_KEY ?? "");
        const given = (env.__keys ?? []).includes("OPENAI_API_KEY");
        return { on: !!key, fromSecret: !!key && !given, hint: key && given ? `…${key.slice(-4)}` : null, minutes: talkMinutes(env),
          choices: TALK_MINUTES_CHOICES, cents: VOICE_CENTS_PER_MINUTE, startAt: TALK_MINUTES_NEW };
      };
      if (url.pathname === "/setup/talk" && request.method === "GET") {
        if (!(await isOwner(env, request))) return Response.redirect(new URL("/setup", url).toString(), 303);
        const said = { on: "Talk is on: the Talk tab is in your house's app now.", minutes: "Saved.", off: "The key is out of your house, and the Talk tab is gone." }[url.searchParams.get("talk")] ?? null;
        return setupPage({ state: "talk", talk: talkInfo(), flash: said });
      }
      if (url.pathname === "/setup/dj-preset" && request.method === "GET") {
        if (!(await isOwner(env, request))) return Response.redirect(new URL("/setup", url).toString(), 303);
        const madeN = Number(url.searchParams.get("made")) || null, gone = Number(url.searchParams.get("removed")) || null;
        return setupPage({ state: "djpreset", djpreset: await djPresetInfo(madeN, url.searchParams.get("empty") === "1"),
          flash: gone ? `Preset ${gone} is free again. Its playlist is still in your Spotify.` : null });
      }
      if (url.pathname === "/setup/endless" && request.method === "GET") {
        if (!(await isOwner(env, request))) return Response.redirect(new URL("/setup", url).toString(), 303);
        const asked = url.searchParams.get("fresh");
        const info = endlessInfo();
        const laneJust = url.searchParams.get("lane") === "made";
        return setupPage({ state: "endless", endless: { ...info, laneJust, failed: !!asked && asked !== "asked", first: info.made && !laneJust ? await firstSet(env) : null },
          flash: laneJust ? "Made: a playlist called Guest DJ is in your Spotify account now." :
            asked === "asked" ? "Made. The house DJ's first set is being written." :
            asked ? "Made. The first set could not be asked for just now: open the DJ's page, below, and tap Start fresh." : null });
      }
      // THE HOUSE'S KEYS AND ITS SIGNED-IN BROWSERS (the locks review,
      // 2026-10-25: a leaked key or a lost phone had no way out but a
      // hand-edited backup or wrangler). Each made key the store holds can be
      // made new; one a Worker secret holds is wrangler's to change. The
      // owner's only.
      if (url.pathname === "/setup/keys" && request.method === "GET") {
        const s = await ownerState(env, request);
        if (!s.owner) return Response.redirect(new URL("/setup", url).toString(), 303);
        const renewed = MADE_KEYS.includes(url.searchParams.get("renewed")) ? url.searchParams.get("renewed") : null;
        const out = url.searchParams.get("out");
        return setupPage({ state: "keys", keys: {
          keys: MADE_KEYS.map((name) => ({ name, held: !!env[name], stored: (env.__keys ?? []).includes(name) })),
          browsers: Number(s.browsers) || 1, renewed, signedOut: /^[0-9]{1,2}$/.test(out ?? "") ? Number(out) : null } });
      }
      // UPDATES (MC-34 stage 2, updates.js): a house made by the Deploy
      // button, its version and the newest, its owner's GitHub copy, the
      // link that turns updates on and the one that runs one.
      if (url.pathname === "/setup/updates" && request.method === "GET") {
        if (!(await isOwner(env, request))) return Response.redirect(new URL("/setup", url).toString(), 303);
        const up = await updateFacts(env);
        if (!up) return Response.redirect(new URL("/setup", url).toString(), 303);
        return setupPage({ state: "updates", updates: up,
          flash: url.searchParams.get("saved") ? "Kept. Now turn updates on, once, below." : null });
      }
      // TURNED ON (2026-10-26): the house cannot read a private copy to see
      // the workflow there, so the press that opens GitHub's page counts as
      // turning updates on, for that copy. A link, not a form: the pages'
      // form-action 'self' would stop a form's redirect to GitHub. What it
      // sets only folds a step away, so a stranger's link does no harm.
      if (url.pathname === "/setup/updates/on" && request.method === "GET") {
        if (!(await isOwner(env, request))) return Response.redirect(new URL("/setup", url).toString(), 303);
        const up = await updateFacts(env);
        if (!up?.own) return Response.redirect(new URL("/setup/updates", url).toString(), 303);
        try { await choosePageSetting(env, "UPDATES_ON", up.own); } catch { /* step 1 shows again; harmless */ }
        return new Response(null, { status: 303, headers: { location: up.turnOn, "cache-control": "no-store" } });
      }
      // THE HOUSE ON THE PHONE, BY A CODE ON THIS SCREEN (the owner,
      // 2026-12-08: "build the qr sign in"; claim.js phoneCode). /setup/phone
      // is the owner's: its button makes a code, drawn as a QR code of
      // /setup/in#<code>. The code rides in the address's fragment, which no
      // browser sends, so it is in no request line and no log; the phone's
      // page reads it and posts it. /setup/in is anyone's, like the recovery
      // form: the code is what is asked.
      const phoneInfo = (more = {}) => ({ house: env.PROGRAM_LIBRARY_KEY ? `/buttons/${env.PROGRAM_LIBRARY_KEY}/wiim` : null,
        address: `${url.origin}/setup`, ...more });
      if (url.pathname === "/setup/phone" && request.method === "GET") {
        if (!(await isOwner(env, request))) return Response.redirect(new URL("/setup", url).toString(), 303);
        return setupPage({ state: "phone", phone: phoneInfo({ signed: url.searchParams.get("signed") === "1", done: url.searchParams.get("done") === "1" }) });
      }
      if (url.pathname === "/setup/in" && request.method === "GET") return setupPage({ state: "phonein" });
      // BACKUP AND REPAIR (backup.js): the owner's only, every one.
      if (["/setup/backup", "/setup/restore", "/setup/check"].includes(url.pathname) && request.method === "GET") {
        if (!(await isOwner(env, request))) return Response.redirect(new URL("/setup", url).toString(), 303);
        if (url.pathname === "/setup/backup") {
          const day = new Date().toISOString().slice(0, 10);
          return new Response(JSON.stringify(await makeBackup(env, url.host), null, 2), { headers: {
            "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff",
            "content-disposition": `attachment; filename="house-backup-${day}.json"` } });
        }
        if (url.pathname === "/setup/restore") return setupPage({ state: "restore" });
        return setupPage({ state: "check", rows: await checkHouse(env) });
      }
      // FINDING THE SPEAKERS (the forum road, 2026-10-17): what Spotify sees
      // now, one call, asked for by the owner; a speaker asleep is not in it.
      const findSpeakers = async () => {
        if (!env.SPOTIFY_CLIENT_ID) return { why: "Set up the Spotify app first: the house finds speakers through Spotify." };
        try {
          const budget = withBudget(env, { remaining: 6 });
          const { devices = [] } = await spotify(budget, "GET", "/me/player/devices");
          // PLAYING NOW is the player's word, not the list's "active": Spotify
          // keeps that on the last speaker used, playing or not (the trial,
          // 2026-10-17: the Ultra, idle, was marked, and named "Pro Plus").
          let playingId = null;
          try { const p = await spotify(budget, "GET", "/me/player"); playingId = p?.is_playing ? p?.device?.id ?? null : null; } catch { playingId = null; }
          // A WiiM can be listed under its id for a name (a known fault, the
          // owner's house, 2026-10-17): the house's own note of its name, as
          // every page uses; one it has no name for is counted, not listed.
          const shown = await Promise.all(devices.map(async (d) => ({ d, name: String(await deviceDisplayName(env, d) ?? "").trim() })));
          const named = shown.filter((x) => x.name && x.name !== x.d?.id && x.name.length <= 60);
          // The nameless, each with its id (Spotify's, not a secret) to name
          // it by, and whether it is the one playing now, so the owner can
          // tell which WiiM it is.
          const nameless = shown.filter((x) => !named.includes(x) && /^[A-Za-z0-9_-]{8,64}$/.test(String(x.d?.id ?? "")))
            .map((x) => ({ id: x.d.id, active: x.d.id === playingId }));
          // Those Spotify shows only a code for but the house has a name for
          // (named on this page, or seen once): offered for renaming.
          const noted = named.filter((x) => x.d?.name === x.d?.id).map((x) => ({ id: x.d.id, name: x.name, active: x.d.id === playingId }));
          // What Spotify calls each (a WiiM says "AVR"; an Echo "Speaker"):
          // the WiiM question's first guess.
          const avr = [...new Set(named.filter((x) => /^avr$/i.test(String(x.d?.type ?? ""))).map((x) => x.name))];
          return { names: [...new Set(named.map((x) => x.name))], nameless, noted, avr,
            taken: named.map((x) => ({ id: x.d.id, name: x.name.toLowerCase() })) };
        } catch {
          return { why: "Spotify did not answer just now. If the house is not signed in to Spotify yet, do that first; else try again in a minute." };
        }
      };
      if (url.pathname === "/setup/speaker" && request.method === "GET") {
        if (!(await isOwner(env, request))) return Response.redirect(new URL("/setup", url).toString(), 303);
        const find = url.searchParams.get("find") === "1" ? await findSpeakers() : null;
        const kept = url.searchParams.get("saved") === "rooms";
        const named = url.searchParams.get("named");
        // A nameless speaker played on to tell which it is (the owner's second
        // run, 2026-10-17: "why should I know that the a48c speaker is the Pro
        // Plus?"): said by the names, not at the top.
        const tried = /^[A-Za-z0-9]{4}$/.test(url.searchParams.get("tried") ?? "") ? url.searchParams.get("tried") : null;
        const triedSaid = !tried ? null : url.searchParams.get("ok") === "1"
          ? `Playing on the speaker with the code ending ${tried}: listen for which one it is, then give it that name below.`
          : `Spotify would not play on the speaker with the code ending ${tried}. Start music on it from the Spotify app instead, then find again: it is marked playing now.`;
        return setupPage({ state: "speaker", speaker: { ...speakerChoice(), found: find?.names ?? null, nameless: find?.nameless ?? [], noted: find?.noted ?? [], avr: find?.avr ?? [], triedSaid },
          flash: find?.why ?? (named ? `Named: ${named.slice(0, 40)}. It is on the house's list.`
            : kept ? "Speakers kept. Now choose the one that plays when nobody names a speaker." : null) });
      }
      // THE SPOTIFY APP (the keys design): its Client ID, given by the owner,
      // with the exact redirect address to paste into Spotify's dashboard.
      // A Client ID set as a Worker secret (the owner's house) is not the
      // page's to replace: a secret of the name always wins over a kept key.
      const appInfo = () => ({ redirect: callbackUrl(env, url.origin), held: !!env.SPOTIFY_CLIENT_ID,
        fromSecret: !!env.SPOTIFY_CLIENT_ID && !(env.__keys ?? []).includes("SPOTIFY_CLIENT_ID") });
      if (url.pathname === "/setup/spotify-app" && request.method === "GET") {
        if (!(await isOwner(env, request))) return Response.redirect(new URL("/setup", url).toString(), 303);
        return setupPage({ state: "spotifyapp", app: appInfo() });
      }
      // THE HOME HELPER (MC-31 stage 5): its command, with a pairing code for
      // its key since 2026-10-21, what it reads, and its Remove.
      if (url.pathname === "/setup/helper" && request.method === "GET") {
        if (!(await isOwner(env, request))) return Response.redirect(new URL("/setup", url).toString(), 303);
        let h = null;
        try { h = await station(env, "helper-get", {}); } catch { h = null; }
        return setupPage({ state: "helper", helper: { house: url.origin, key: env.HELPER_SECRET ?? null,
          pair: env.HELPER_SECRET ? await helperPairCode(env.HELPER_SECRET) : null, hands: !!h?.hands, known: !!h?.doc,
          saw: helperSaw(h?.doc), names: parseSpeakers(env).map((b) => b.name) },
          flash: HELPER_REMOVED_SAID[url.searchParams.get("removed") ?? ""] ?? null });
      }
      // CLAUDE OR CHATGPT: the house's address and the steps for both.
      if (url.pathname === "/setup/app" && request.method === "GET") {
        if (!(await isOwner(env, request))) return Response.redirect(new URL("/setup", url).toString(), 303);
        // Heard from yet (the test house run, 2026-11-10: the owner waited on
        // this page for the tick, which only the checklist showed): until the
        // first call, the page watches for it and goes back to the checklist.
        const heard = await readSeen(env).then((s) => !!s?.connector).catch(() => false);
        return setupPage({ state: "assistant", assistant: { heard, address: env.MCP_SECRET ? `${url.origin}/mcp/${env.MCP_SECRET}` : null } });
      }
      const zoneChoice = () => ({ current: zoneValid(env.HOUSE_TZ) ? env.HOUSE_TZ : null, fileSays: (env.__vars ?? {}).HOUSE_TZ ?? null });
      if (url.pathname === "/setup/timezone" && request.method === "GET") {
        if (!(await isOwner(env, request))) return Response.redirect(new URL("/setup", url).toString(), 303);
        return setupPage({ state: "timezone", timezone: zoneChoice() });
      }
      if (request.method !== "POST") return new Response("method not allowed", { status: 405 });
      // The page's own origin, or, where a browser sent "null", its own word
      // that the form came from this site (Sec-Fetch-Site, which no page
      // script can set).
      const origin = request.headers.get("origin");
      const sameSite = origin === url.origin ||
        ((!origin || origin === "null") && request.headers.get("sec-fetch-site") === "same-origin");
      if (!sameSite) {
        return roomPage(renderRefusal({ why: "This form has to be sent from the house's own setup page.", back: "/setup" }),
          { status: 403, headers: { "cache-control": "no-store" } });
      }
      // SAVED IN THE PHONE'S PASSWORDS (2026-11-05, the owner: "nobody would
      // remember this password"): the form under a new recovery code exists so
      // the phone or browser offers to keep it, which a form sent and answered
      // is what they wait for. Nothing it sends is read.
      if (url.pathname === "/setup/saved") {
        return new Response(null, { status: 303, headers: { location: "/setup", "cache-control": "no-store" } });
      }
      const form = await request.formData().catch(() => null);
      if (url.pathname === "/setup/restore") {
        if (!(await isOwner(env, request))) return Response.redirect(new URL("/setup", url).toString(), 303);
        const file = form?.get("file");
        const text = file && typeof file.text === "function" && file.size <= 65536 ? await file.text() : null;
        const out = text == null ? { why: "Choose the backup file first (a small .json file)." } : await restoreBackup(env, text);
        if (!out.ok) return setupPage({ state: "restore", flash: out.why }, 400);
        return new Response(null, { status: 303, headers: { location: "/setup?saved=restore", "cache-control": "no-store" } });
      }
      if (url.pathname === "/setup/curator") {
        if (!(await isOwner(env, request))) return Response.redirect(new URL("/setup", url).toString(), 303);
        const id = String(form?.get("routine") ?? "").trim().match(/trig_[A-Za-z0-9]{10,64}/)?.[0] ?? null;
        const token = String(form?.get("token") ?? "").trim();
        if (!id) return setupPage({ state: "curator", curator: await curatorInfo("That is not the task's address: open the task at claude.ai and copy its address, which ends in trig_ and some letters.", true) }, 400);
        if (token && !/^[A-Za-z0-9_-]{20,300}$/.test(token)) {
          return setupPage({ state: "curator", curator: await curatorInfo("That is not the task's token. It is shown once, when it is made: if it is gone, Edit the task, API, Regenerate.", true) }, 400);
        }
        if (!token && !env.REQUEST_ROUTINE_TOKEN) {
          return setupPage({ state: "curator", curator: await curatorInfo("Paste the task's token too: it is shown once, when the task is made.", true) }, 400);
        }
        // In one write (Codex, 2026-10-17), and the house rings it for each
        // job (the trial, 2026-10-17: a blank house's file has it off, so its
        // first fresh set waited for the hourly check).
        const changed = id !== env.REQUEST_ROUTINE_ID || (token && token !== env.REQUEST_ROUTINE_TOKEN);
        await choosePageSettings(env, { REQUEST_ROUTINE_ID: id, REQUESTS_ENABLED: "true", AUTOFULFILL_ENABLED: "true", CURATOR: "claude" },
          token ? { REQUEST_ROUTINE_TOKEN: token } : {});
        // A new task proves itself: the old one's check-in no longer counts.
        if (changed) { try { await programsKV(env).delete(CURATOR_SEEN_KEY); } catch { /* the checklist shows the old one */ } }
        return new Response(null, { status: 303, headers: { location: "/setup/curator?saved=1#done", "cache-control": "no-store" } });
      }
      // TALK'S KEY AND MINUTES (MC-40). The key is TESTED before it is kept:
      // the house asks OpenAI for the voice model with it, since a new
      // account may not be let near that model, and a key that cannot use
      // it would only fail later, on the Talk tab, with no reason given.
      if (url.pathname === "/setup/talk") {
        if (!(await isOwner(env, request))) return Response.redirect(new URL("/setup", url).toString(), 303);
        const again = (why, status) => setupPage({ state: "talk", talk: talkInfo(), flash: why }, status);
        const what = String(form?.get("do") ?? "");
        const done = (code) => new Response(null, { status: 303, headers: { location: `/setup/talk?talk=${code}#done`, "cache-control": "no-store" } });
        const mins = Number(form?.get("minutes"));
        if (what === "minutes") {
          if (!TALK_MINUTES_CHOICES.includes(mins)) return again("Choose the minutes from the list.", 400);
          await choosePageSetting(env, "TALK_MINUTES", String(mins));
          return done("minutes");
        }
        if (talkInfo().fromSecret) return again("This house's key is set as a Worker secret, so it is not changed here.", 409);
        if (what === "remove") {
          try { await giveHouseKey(env, "OPENAI_API_KEY", null); } catch { return again("That could not be done just now. Nothing was changed; try again in a moment.", 503); }
          // And the copy the ledger keeps for hanging calls up (station.js).
          try { await station(env, "voice-forget-key", {}); } catch { /* it goes at the ledger's next sweep */ }
          return done("off");
        }
        if (what !== "key") return again("Nothing was changed.", 400);
        const key = String(form?.get("key") ?? "").trim();
        if (!/^sk-[A-Za-z0-9_-]{20,290}$/.test(key)) return again("That does not look like an OpenAI key: it starts with sk- and is one long word. Copy it again from OpenAI's API keys page.", 400);
        let ask = null;
        try { ask = await fetch(`https://api.openai.com/v1/models/${VOICE_MODEL}`, { headers: { authorization: `Bearer ${key}` } }); } catch { ask = null; }
        if (!ask || ask.status >= 500) return again("OpenAI could not be reached to test the key. Nothing was kept; try again in a minute.", 503);
        if (ask.status === 401) return again("OpenAI did not accept that key. Nothing was kept: create a new key there and paste it again.", 400);
        if (!ask.ok) {
          return again(`OpenAI accepted the key, but it cannot use the voice model (${VOICE_MODEL}) yet. Nothing was kept. A new account ` +
            "usually needs credit added first, and sometimes its organisation verified, on platform.openai.com.", 400);
        }
        try {
          await giveHouseKey(env, "OPENAI_API_KEY", key);
          // A house turning Talk on here starts at 30 minutes a day, unless it chose otherwise.
          await choosePageSetting(env, "TALK_MINUTES", String(TALK_MINUTES_CHOICES.includes(mins) ? mins : TALK_MINUTES_NEW));
        } catch { return again("The key could not be kept just now. Try again in a moment.", 503); }
        return done("on");
      }
      // A DJ PRESET MADE, OR REMOVED (MC-40, tasks/mc40-dj-presets.md). Made:
      // a private playlist named for the DJ, their starter set in it, and
      // the preset added to the page's ENDLESS. In a house no curator has
      // checked in with, the setting carries the word `waits`: the preset
      // plays its songs and nothing tries to refill it. Where a curator
      // works it is endless from its first press, the starter hour standing
      // in for a first fresh set, so no run is spent.
      if (url.pathname === "/setup/dj-preset") {
        if (!(await isOwner(env, request))) return Response.redirect(new URL("/setup", url).toString(), 303);
        const info = await djPresetInfo();
        const again = (why, status) => setupPage({ state: "djpreset", djpreset: info, flash: why }, status);
        if (info.fromFile) return again("This house's DJ presets are set in its own file.", 409);
        const cfg = parseEndless(env);
        const n = Number(form?.get("button"));
        if (String(form?.get("do") ?? "") === "remove") {
          const pre = (cfg?.presets ?? []).find((x) => !x.lane && x.button === n) ?? null;
          if (!pre) return again("That preset is not a DJ's.", 400);
          try {
            await endlessUpdate(env, (st) => { forgetPreset(st, pre.button); return {}; });
            await choosePageSetting(env, "ENDLESS", endlessJson(cfg, cfg.presets.filter((x) => x !== pre)));
            await programsKV(env).put(retiredKey(pre.dj), JSON.stringify({ playlist: pre.playlist, button: pre.button, at: new Date().toISOString() }));
            await programsKV(env).delete(toSaveKey(pre.button)).catch(() => {});
          } catch { return again("That could not be done just now. Nothing was changed; try again in a moment.", 503); }
          return new Response(null, { status: 303, headers: { location: `/setup/dj-preset?removed=${pre.button}`, "cache-control": "no-store" } });
        }
        const dj = info.djs.find((d) => d.key === String(form?.get("dj") ?? "")) ?? null;
        if (!dj) {
          const has = info.made.find((m) => m.key === String(form?.get("dj") ?? ""));
          return has ? again(`${has.name} has preset ${has.btn} already.`, 409) : again("Choose a DJ.", 400);
        }
        if (!Number.isInteger(n) || n < 1 || n > 12) return again("Choose a preset number from 1 to 12.", 400);
        const holds = info.numbers.find((x) => x.n === n)?.taken ?? null;
        if (holds) return again(`Preset ${n} is taken (${holds}): choose another.`, 400);
        if (!info.ready) return again("Set up the Spotify app and sign in to Spotify first: the house makes the playlist there.", 409);
        // The playlist this DJ gave up, where there is one, so there is never
        // a second list of the same name; else a new one, with the starter set.
        let playlist = null, empty = false;
        try {
          const cat = catalogFor(withBudget(env, { remaining: 8 }), "spotify");
          const kept = await programsKV(env).get(retiredKey(dj.key), { type: "json" }).catch(() => null);
          if (kept?.playlist) { try { await cat.items(kept.playlist, null); playlist = kept.playlist; } catch { playlist = null; } }
          if (!playlist) {
            playlist = (await cat.createPlaylist({ name: dj.name, public: false, description: `${dj.name}, on preset ${n}.` }))?.id ?? null;
            // Left out without a word if Spotify refuses: the page then says to ask the DJ for a set first.
            if (playlist) { try { await cat.appendItems(playlist, starterUris(dj.key)); } catch { empty = true; } }
          }
        } catch { playlist = null; }
        if (!playlist) return again("Spotify would not make the playlist just now. Is the house signed in to Spotify? Try again in a minute.", 503);
        const base = cfg ?? { mode: "live", dailyRuns: 12, presets: [], ...(info.waits ? { waits: true } : {}) };
        try {
          await endlessUpdate(env, (st) => { forgetPreset(st, n); return {}; });
          await choosePageSetting(env, "ENDLESS", endlessJson(base, [...base.presets, { button: n, dj: dj.key, playlist, hours: 4 }]));
          await programsKV(env).put(toSaveKey(n), JSON.stringify({ dj: dj.key, playlist, at: new Date().toISOString() }));
          await programsKV(env).delete(retiredKey(dj.key)).catch(() => {});
        } catch { return again("The preset could not be kept just now. Nothing was changed; try again in a moment.", 503); }
        return new Response(null, { status: 303, headers: { location: `/setup/dj-preset?made=${n}${empty ? "&empty=1" : ""}`, "cache-control": "no-store" } });
      }
      if (url.pathname === "/setup/endless") {
        if (!(await isOwner(env, request))) return Response.redirect(new URL("/setup", url).toString(), 303);
        const again = (why, status) => setupPage({ state: "endless", endless: endlessInfo(), flash: why }, status);
        const has = parseEndless(env);
        if (has?.presets?.some((p) => p.lane)) return again("This house already has its DJ presets.", 409);
        if (!curatorKind(env)) return again("Set up the curator first: it writes the endless DJs' sets.", 409);
        // THE LANE'S STEP (MC-40): DJ presets are there already, made on
        // their own page. The guest DJ preset is ADDED to the ENDLESS that
        // is there, every preset and number kept.
        if (has?.presets?.length) {
          if (!endlessOnPage(env)) return again("This house's DJ presets are set in its own file.", 409);
          if (waiting(env)) return again("Your curator has not checked in yet. Send it a test from its page first: your DJ presets become endless then, and the guest DJ preset can be made.", 409);
          const laneN = Number(form?.get("lane"));
          if (!Number.isInteger(laneN) || laneN < 1 || laneN > 12) return again("Choose a preset number from 1 to 12.", 400);
          if (endlessInfo().taken.includes(laneN)) return again(`Preset ${laneN} already plays something of the house's: choose another.`, 400);
          let guestPl;
          try {
            guestPl = await catalogFor(withBudget(env, { remaining: 4 }), "spotify").createPlaylist({ name: "Guest DJ", public: false, description: `Any DJ played endless, on preset ${laneN}.` });
          } catch {
            return again("Spotify would not make the playlist just now. Is the house signed in to Spotify? Try again in a minute.", 503);
          }
          await choosePageSetting(env, "ENDLESS", endlessJson(has, [...has.presets, { button: laneN, lane: true, playlist: guestPl.id, hours: 4 }]));
          return new Response(null, { status: 303, headers: { location: "/setup/endless?lane=made", "cache-control": "no-store" } });
        }
        const dj = endlessDjs().find((d) => d.key === String(form?.get("dj") ?? ""));
        const own = Number(form?.get("own")), lane = Number(form?.get("lane"));
        const taken = requestsButtons();
        if (!dj) return again("Choose the house DJ.", 400);
        if (![own, lane].every((n) => Number.isInteger(n) && n >= 1 && n <= 12) || own === lane) {
          return again("Choose two different preset numbers, 1 to 12.", 400);
        }
        if (taken.includes(own) || taken.includes(lane)) return again(`Preset ${taken.includes(own) ? own : lane} is the Requests preset: choose another.`, 400);
        let mine, guest;
        try {
          const spotifyCat = catalogFor(withBudget(env, { remaining: 6 }), "spotify");
          mine = await spotifyCat.createPlaylist({ name: dj.name, public: false, description: `${dj.name}, endless, on preset ${own}.` });
          guest = await spotifyCat.createPlaylist({ name: "Guest DJ", public: false, description: `Any DJ played endless, on preset ${lane}.` });
        } catch {
          return again("Spotify would not make the playlists just now. Is the house signed in to Spotify? Try again in a minute.", 503);
        }
        const cfg = { mode: "live", dailyRuns: 12, presets: [
          { button: own, dj: dj.key, playlist: mine.id, hours: 4 }, { button: lane, lane: true, playlist: guest.id, hours: 4 }] };
        const json = JSON.stringify(cfg);
        await choosePageSetting(env, "ENDLESS", json);
        // The house DJ's first set, asked for now and started on the default
        // speaker when it lands, so the preset can be saved while it plays.
        const speaker = fallbackDevice(env);
        let fresh = { status: "off" };
        if (speaker) { try { fresh = await endlessStartFresh({ ...env, ENDLESS: json }, { button: own, device: speaker }); } catch { fresh = { status: "failed" }; } }
        return new Response(null, { status: 303, headers: { location: `/setup/endless?fresh=${encodeURIComponent(fresh.status ?? "failed")}`, "cache-control": "no-store" } });
      }
      // REMOVE THE HOME HELPER (the owner, 2026-10-21: "an easy button"): sent
      // down its line, and the helper takes itself off its computer. Only a
      // helper the install made can; one set up by hand says so.
      if (url.pathname === "/setup/updates") {
        if (!(await isOwner(env, request))) return Response.redirect(new URL("/setup", url).toString(), 303);
        const up = await updateFacts(env);
        if (!up) return Response.redirect(new URL("/setup", url).toString(), 303);
        const own = githubRepo(form?.get("repo"));
        if (!own) {
          return setupPage({ state: "updates", updates: up,
            flash: "That is not a GitHub repository's address. It looks like github.com/your-name/your-house." }, 400);
        }
        await choosePageSetting(env, "UPDATE_REPO", own.web);
        return new Response(null, { status: 303, headers: { location: "/setup/updates?saved=1#turn-on", "cache-control": "no-store" } });
      }
      if (url.pathname === "/setup/keys") {
        if (!(await isOwner(env, request))) return Response.redirect(new URL("/setup", url).toString(), 303);
        const what = String(form?.get("key") ?? "");
        if (what === "browsers") {
          const out = await signOutOthers(env, request);
          return new Response(null, { status: 303, headers: { location: `/setup/keys?out=${out?.ok ? Number(out.signed_out) || 0 : 0}#browsers`, "cache-control": "no-store" } });
        }
        if (!MADE_KEYS.includes(what)) return Response.redirect(new URL("/setup/keys", url).toString(), 303);
        const made = await renewHouseKey(env, what);
        // The helper's line, opened with the old key, is closed at once.
        if (made && what === "HELPER_SECRET") { try { await station(env, "helper-drop", {}); } catch { /* it fails its next sign-in */ } }
        return new Response(null, { status: 303, headers: { location: made ? `/setup/keys?renewed=${what}#done` : "/setup/keys", "cache-control": "no-store" } });
      }
      if (url.pathname === "/setup/helper/remove") {
        if (!(await isOwner(env, request))) return Response.redirect(new URL("/setup", url).toString(), 303);
        let out = null;
        try { out = await station(env, "helper-command", { cmd: "remove" }); } catch { out = null; }
        const code = out?.ok ? "removing" : ["helper-off", "timeout", "not-installed"].includes(out?.code) ? out.code : "failed";
        return new Response(null, { status: 303, headers: { location: `/setup/helper?removed=${code}#done`, "cache-control": "no-store" } });
      }
      if (url.pathname === "/setup/curator/wake") {
        if (!(await isOwner(env, request))) return Response.redirect(new URL("/setup", url).toString(), 303);
        // A ChatGPT curator is sent a test event (MC-31 6b): its Work chat
        // runs the round, and its list_requests is the check-in.
        if (curatorKind(env) === "chatgpt") {
          const heard = await sendWorkEvent(env, "setup-check");
          return new Response(null, { status: 303, headers: { location: `/setup/curator?with=chatgpt&woke=${heard ? `1&at=${Date.now()}` : 0}#done`, "cache-control": "no-store" } });
        }
        // A curator saved before the house rang it for its jobs is switched
        // on by its first wake (the trial's, 2026-10-17).
        if (env.AUTOFULFILL_ENABLED !== "true" && env.REQUEST_ROUTINE_ID) await choosePageSetting(env, "AUTOFULFILL_ENABLED", "true");
        const ok = await fireRoutine(env, "setup-check");
        return new Response(null, { status: 303, headers: { location: `/setup/curator?woke=${ok ? `1&at=${Date.now()}` : 0}#done`, "cache-control": "no-store" } });
      }
      // THE ONE CURATOR (MC-31 6b, step 5): ChatGPT, or back to the Claude
      // task already kept. Switching rings only the one chosen from then on.
      if (url.pathname === "/setup/curator/use") {
        if (!(await isOwner(env, request))) return Response.redirect(new URL("/setup", url).toString(), 303);
        const who = String(form?.get("who") ?? "");
        if (who === "chatgpt") {
          await choosePageSettings(env, { CURATOR: "chatgpt", REQUESTS_ENABLED: "true", AUTOFULFILL_ENABLED: "true" });
          return new Response(null, { status: 303, headers: { location: "/setup/curator?with=chatgpt&saved=1#done", "cache-control": "no-store" } });
        }
        if (who === "claude" && env.REQUEST_ROUTINE_ID) {
          await choosePageSettings(env, { CURATOR: "claude" });
          return new Response(null, { status: 303, headers: { location: "/setup/curator?with=claude#done", "cache-control": "no-store" } });
        }
        return new Response(null, { status: 303, headers: { location: "/setup/curator?with=claude", "cache-control": "no-store" } });
      }
      if (url.pathname === "/setup/requests") {
        if (!(await isOwner(env, request))) return Response.redirect(new URL("/setup", url).toString(), 303);
        const n = Number(form?.get("button"));
        const again = (why, status) => setupPage({ state: "requests", requests: { now: requestsNow(), ready: !!env.SPOTIFY_CLIENT_ID, speaker: env.DEFAULT_DEVICE || null }, flash: why }, status);
        if (!Number.isInteger(n) || n < 1 || n > 12) return again("Choose a preset number from 1 to 12.", 400);
        if (requestsNow()) return again("This house already has its Requests preset.", 409);
        if (housePresetNumbers().includes(n)) return again(`Preset ${n} already plays something of the house's: choose another.`, 400);
        let made;
        try {
          made = await catalogFor(withBudget(env, { remaining: 4 }), "spotify").createPlaylist({ name: "Requests", public: false,
            description: "The house's Requests preset: each set a DJ is asked for lands here." });
        } catch {
          return again("Spotify would not make the playlist just now. Is the house signed in to Spotify? Try again in a minute.", 503);
        }
        // A FEW SONGS TO START WITH (the onboarding review, 2026-11-09): an
        // empty playlist cannot be played, so the preset could not be saved
        // until the assistant was added and a first set had landed. Three
        // songs by their ids (no search), so the preset is saved straight
        // away; the first set a DJ is asked for replaces them. Left out
        // without a word if Spotify refuses: the page says what to do then.
        try { await catalogFor(withBudget(env, { remaining: 2 }), "spotify").appendItems(made.id, STARTER_SONGS); } catch { /* an empty Requests, as before */ }
        // The preset list as the page keeps it: the new requests preset, and
        // whatever else the house has on other numbers.
        let list = [];
        try { list = typeof env.BUTTONS === "string" ? JSON.parse(env.BUTTONS) : (Array.isArray(env.BUTTONS) ? env.BUTTONS : []); } catch { list = []; }
        list = list.filter((b) => b?.button !== n && !(b?.guest && (b.catalog ?? "spotify") === "spotify"));
        list.push({ button: n, guest: true, live: true, name: "Requests", playlist: made.id, catalog: "spotify" });
        await choosePageSetting(env, "BUTTONS", JSON.stringify(list));
        return new Response(null, { status: 303, headers: { location: "/setup/requests?made=1", "cache-control": "no-store" } });
      }
      // PLAY ON A NAMELESS SPEAKER, to hear which one it is: what the account
      // last played, moved there (Spotify's transfer, with play).
      if (url.pathname === "/setup/identify") {
        if (!(await isOwner(env, request))) return Response.redirect(new URL("/setup", url).toString(), 303);
        const id = String(form?.get("id") ?? "");
        if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) return setupPage({ state: "speaker", speaker: speakerChoice(), flash: "That is not a speaker's code." }, 400);
        let ok = false;
        try {
          await spotify(withBudget(env, { remaining: 4 }), "PUT", "/me/player", { body: { device_ids: [id], play: true } });
          ok = true;
        } catch { ok = false; }
        return new Response(null, { status: 303, headers: { "cache-control": "no-store",
          location: `/setup/speaker?find=1&tried=${encodeURIComponent(id.slice(-4))}&ok=${ok ? 1 : 0}#unnamed` } });
      }
      if (url.pathname === "/setup/name") {
        if (!(await isOwner(env, request))) return Response.redirect(new URL("/setup", url).toString(), 303);
        // SEVERAL AT ONCE (the owner's test, 2026-11-09: two WiiMs without a
        // name were two saves and two reloads, and read as one going missing
        // after the other): each id with its name, a box left empty skipped.
        const ids = (form?.getAll("id") ?? []).map(String);
        const said = (form?.getAll("name") ?? []).map((n) => String(n).replace(/[\u0000-\u001f]/g, "").trim());
        const pairs = ids.map((id, i) => ({ id, name: said[i] ?? "" })).filter((x) => x.name);
        if (!pairs.length || pairs.some((x) => !/^[A-Za-z0-9_-]{8,64}$/.test(x.id) || x.name.length > 40)) {
          return setupPage({ state: "speaker", speaker: speakerChoice(), flash: "Give the speaker a name of 1 to 40 characters." }, 400);
        }
        // One name, one speaker (the trial: two called "Pro Plus"), among
        // the ones sent together too.
        const now = await findSpeakers();
        const low = (n) => n.toLowerCase();
        const clash = pairs.find((x, i) => (now.taken ?? []).some((t) => t.name === low(x.name) && t.id !== x.id) ||
          pairs.some((y, j) => j !== i && low(y.name) === low(x.name)));
        if (clash) {
          return setupPage({ state: "speaker", speaker: { ...speakerChoice(), found: now.names ?? null, nameless: now.nameless ?? [], noted: now.noted ?? [] },
            flash: `Another speaker is already called ${clash.name}: give this one its own name.` }, 409);
        }
        for (const x of pairs) await nameDevice(env, x.id, x.name);
        // On the house's list too, beside the ones already there.
        const rooms = [...new Set([...setupRooms(), ...pairs.map((x) => x.name)])].slice(0, 24);
        const fileSays = (env.__vars ?? {}).ROOM_DEVICES;
        const json = JSON.stringify(rooms);
        await choosePageSetting(env, "ROOM_DEVICES", fileSays && JSON.stringify(JSON.parse(fileSays)) === json ? fileSays : json);
        return new Response(null, { status: 303, headers: { "cache-control": "no-store",
          location: `/setup/speaker?find=1&named=${encodeURIComponent(pairs.map((x) => x.name).join(", "))}` } });
      }
      if (url.pathname === "/setup/rooms") {
        if (!(await isOwner(env, request))) return Response.redirect(new URL("/setup", url).toString(), 303);
        const rooms = [...new Set((form?.getAll("room") ?? []).map((n) => String(n).trim()).filter((n) => n && n.length <= 60))].slice(0, 24);
        if (!rooms.length) {
          return setupPage({ state: "speaker", speaker: speakerChoice(), flash: "Tick at least one speaker to keep." }, 400);
        }
        // The file's own list hands the setting back to the file.
        const json = JSON.stringify(rooms);
        const fileSays = (env.__vars ?? {}).ROOM_DEVICES;
        await choosePageSetting(env, "ROOM_DEVICES", fileSays && JSON.stringify(JSON.parse(fileSays)) === json ? fileSays : json);
        // Which of them are WiiMs (the owner, 2026-10-17): the Speakers page
        // shows those, and another speaker only while it plays.
        if (!parseSpeakers(env).length) {
          const wiims = [...new Set((form?.getAll("wiim") ?? []).map((n) => String(n).trim()))].filter((n) => rooms.includes(n));
          await choosePageSetting(env, "WIIM_NAMES", JSON.stringify(wiims));
        }
        return new Response(null, { status: 303, headers: { location: "/setup/speaker?saved=rooms", "cache-control": "no-store" } });
      }
      if (url.pathname === "/setup/spotify-app") {
        if (!(await isOwner(env, request))) return Response.redirect(new URL("/setup", url).toString(), 303);
        const id = String(form?.get("client_id") ?? "").trim();
        if (!/^[0-9a-f]{32}$/i.test(id)) {
          return setupPage({ state: "spotifyapp", app: appInfo(),
            flash: "That is not a Client ID: it is 32 letters and digits, from the app's page in Spotify's dashboard." }, 400);
        }
        await giveHouseKey(env, "SPOTIFY_CLIENT_ID", id.toLowerCase());
        return new Response(null, { status: 303, headers: { location: "/setup?saved=spotify-app", "cache-control": "no-store" } });
      }
      if (url.pathname === "/setup/timezone") {
        if (!(await isOwner(env, request))) return Response.redirect(new URL("/setup", url).toString(), 303);
        const tz = String(form?.get("tz") ?? "").trim();
        if (!zoneValid(tz)) {
          return setupPage({ state: "timezone", timezone: zoneChoice(), flash: "That is not a time zone the house knows: a name like America/Los_Angeles." }, 400);
        }
        await choosePageSetting(env, "HOUSE_TZ", tz);
        return new Response(null, { status: 303, headers: { location: "/setup?saved=timezone", "cache-control": "no-store" } });
      }
      if (url.pathname === "/setup/speaker") {
        if (!(await isOwner(env, request))) return Response.redirect(new URL("/setup", url).toString(), 303);
        const pick = String(form?.get("speaker") ?? "");
        if (!setupRooms().includes(pick)) {
          return setupPage({ state: "speaker", speaker: speakerChoice(), flash: "Pick one of the house's speakers." }, 400);
        }
        await choosePageSetting(env, "DEFAULT_DEVICE", pick);
        return new Response(null, { status: 303, headers: { location: "/setup?saved=speaker", "cache-control": "no-store" } });
      }
      if (url.pathname === "/setup/claim") {
        const out = await claimHouse(env, form?.get("key"));
        // THE TIME ZONE, WITH THE CLAIM (the onboarding review, 2026-11-09):
        // the claiming browser's own zone, sent by the form's script, kept
        // where the house has none, so Core has one step fewer. The Time
        // zone row stays, done, with its Change. A failed write leaves the
        // row to do, as before.
        if (out.ok && !zoneValid(env.HOUSE_TZ)) {
          const tz = String(form?.get("tz") ?? "").trim();
          if (zoneValid(tz)) { try { await choosePageSetting(env, "HOUSE_TZ", tz); } catch { /* the row asks */ } }
        }
        if (out.ok) return setupPage({ state: "claimed", recovery: out.recovery }, 200, out.token);
        // The right key, and the house already claimed: its mark is put back
        // if a claim's write of it was lost.
        if (out.code === "claimed") {
          await ensureClaimMark(env);
          return setupPage({ state: "owned", flash: "This house already has an owner." }, 409);
        }
        return setupPage({ state: "open", flash: "That is not this house's setup key." }, 403);
      }
      if (url.pathname === "/setup/phone") {
        const made = await phoneCode(env, request);
        if (!made.ok) return Response.redirect(new URL("/setup", url).toString(), 303);
        const svg = qrSvg(`${url.origin}/setup/in#${made.code}`, { label: "A code that signs your phone in to this house" });
        // `before`: when a phone last came in, as the store had it when it
        // made this code; the page watches for it to move. `left`: how long
        // the code lasts, by the house's clock, never the computer's.
        return setupPage({ state: "phone", phone: phoneInfo({ svg, left: made.left, before: Number(made.at) || 0 }) });
      }
      if (url.pathname === "/setup/in") {
        const out = await phoneSignIn(env, form?.get("code"));
        // Signed in: on by GET, so a reload never posts the spent code.
        if (out.ok) {
          return new Response(null, { status: 303, headers: { location: "/setup/phone?signed=1", "cache-control": "no-store",
            "set-cookie": ownerCookie(out.token) } });
        }
        return setupPage({ state: "phonein", flash: out.code === "expired"
          ? "That code is more than five minutes old. On the computer, make a new one and point the camera at it again."
          : "That code has been used, or a newer one replaced it. On the computer, make a new one and point the camera at it again." }, 403);
      }
      if (url.pathname === "/setup/code") {
        const made = await newRecoveryCode(env, request);
        if (!made.ok) return Response.redirect(new URL("/setup", url).toString(), 303);
        return setupPage({ state: "claimed", recovery: made.recovery, flash: "A new recovery code. The old one no longer works." });
      }
      if (!claimed) return setupPage({ state: "open", flash: "This house has no owner yet: claim it with its setup key." }, 409);
      const out = await recoverOwner(env, form?.get("code"));
      // Signed in: on to the checklist itself, by GET, so a reload never
      // posts the code again.
      if (out.ok) {
        return new Response(null, { status: 303, headers: { location: "/setup?signed=1", "cache-control": "no-store",
          "set-cookie": ownerCookie(out.token) } });
      }
      if (out.code === "unclaimed") return setupPage({ state: "open", flash: "This house has no owner yet: claim it with its setup key." }, 409);
      return setupPage({ state: "owned", flash: "That is not this house's recovery code." }, 403);
    }

    // When the curator last checked in, in the house's words ("at 16:08",
    // "on Thu at 16:08"), only when that is over an hour ago — for the pages
    // that would otherwise promise a set in "a few minutes". Or sooner, once
    // work has waited past twenty minutes (waiting.js, MC-31 6b): a plan's
    // limit run out shows as work nobody answers.
    const curatorQuiet = async () => {
      let at = await curatorQuietSince(env);
      if (!at && await workWaiting(env)) at = await curatorSeenAt(env);
      return at ? atWords(houseClockWords(env, new Date(at).toISOString())) : null;
    };

    const room = url.pathname.match(/^\/buttons\/([A-Za-z0-9_-]{8,128})$/);
    if (room) {
      const key = env.PROGRAM_LIBRARY_KEY;
      if (!key || !sameSecret(room[1], key)) return notFound();
      if (request.method !== "GET") return roomRefuse(405, "The presets page only answers GET.");
      const base = `/buttons/${key}`;
      const budget = { remaining: 40 };
      const envB = withBudget(env, budget);

      // Everything below is independent reads, and walking them one at a time
      // is what made the first deploy take seven seconds cold. Fan out at the
      // platform's simultaneous-connection width; getAccessToken single-flights
      // the refresh, so the fan-out cannot race the token rotation.
      // An error is NOT silence. A token failure or a Spotify 5xx used to fall
      // to null and print "quiet on this account" — a confident claim about a
      // state the server had just failed to read.
      const watch = env.__watch;
      const throttle = await throttledUntil(env);
      watch?.lap("throttle");
      // The RAW read, which every page maps with roomPlaying (there was a
      // second mapping, roomHeld, that saw a paused session; gone 2026-09-22,
      // see roomPlaying): the house's kept answer while the helper says it
      // holds (MC-29), a read otherwise. A no-op catch keeps an unread
      // promise from becoming an unhandled rejection.
      const rawPlayerP = throttle ? null : housePlayer(envB, { deadlineMs: PLAYER_DEADLINE_MS, share: true });
      if (rawPlayerP) rawPlayerP.catch(() => {});
      const playingP = throttle
        ? Promise.resolve({ unknown: true, throttledUntil: throttle })
        : rawPlayerP.then(roomPlaying).catch(() => ({ unknown: true }));
      const summariesP = listProgramSummaries(env).catch(() => []);
      // What the speakers hold, as a phone last read them: a KV read each.
      const boxes = parseSpeakers(env);
      const readingsP = readReadings(env, boxes);
      // THE TAIL'S READS, STARTED NOW (MC-37 step B, 2026-11-02): the stopwatch
      // found the reads after the tiles waited for each other, about 250 ms in
      // a row. Those that need neither the tiles nor the player start here,
      // beside them, and are awaited below where the page needs each, in the
      // order it always did, so an error still surfaces where it did. The
      // endless state, the helper's view and the readings are read once and
      // shared, where each was read up to three times. A promise the page
      // never reaches (an earlier error) is never an unhandled rejection.
      const started = (p) => { if (typeof p?.catch === "function") p.catch(() => {}); return p; };
      const endlessLive = parseEndless(env)?.mode === "live" && !!env.STATION;
      const endP = started(endlessLive ? endlessLoad(env) : null);
      const logP = started(endlessLive ? endlessLogRows(env, 200) : null);
      const hvP = started(helperView(env));
      const owedP = started(tabOwed(env, { state: endP, recs: readingsP }));
      const quietP = started(curatorQuiet());
      // The Tidal request heard by the helper, lit from the first paint
      // (the review, 2026-09-26: it waited for the 30-second poll).
      const lanBandP = (async () => { try { const hv = await hvP;
        return hv.lan ? await lanOnGuest(env, hv.lan, await guestHolders(env)) : null; } catch { return null; } })();

      // ONE READ of the tile cache for the whole wall, and at most one write
      // after it. Eleven keys meant eleven writes a page load against a free
      // tier of a thousand a day (2026-09-06).
      // THE PER-PRESET KEYS IN ONE READ (MC-37 step A): what each preset holds
      // (`current:`), who and what is on a live guest (`on:`, `ask:`), and each
      // house DJ's playlist mark for its row below, asked together beside the
      // tile cache instead of one call each. The keys are the ones the rows
      // below would read; a key the read missed is read as before.
      const roster = roomRoster(env);
      const preKeys = [];
      for (const r of roster) {
        if (r.empty || r.fixed || (r.guest && !r.live) || r.key === "archive") continue;
        if (r.guest) { preKeys.push(`current:${r.playlist}`, `on:${r.playlist}`, `ask:${r.playlist}`, `mark:${r.playlist}`); continue; }
        if (r.zone === "bench") continue;
        const pid = configuredPlaylistId(env, r.button);
        // The mark too: a tile read fresh checks it (driftOf).
        if (pid) preKeys.push(`current:${pid}`, `mark:${pid}`);
      }
      const ecfg = parseEndless(env);
      if (ecfg?.mode === "live") for (const p of ecfg.presets) if (p.playlist) preKeys.push(`mark:${p.playlist}`);
      const kvp = programsKV(env);
      const [tilesMap, pre] = await Promise.all([readTiles(env), kvMany(kvp, preKeys).catch(() => null)]);
      const preText = (k) => (pre?.has(k) ? pre.get(k) : kvp.get(k).catch(() => null));
      const preJson = (k) => (pre?.has(k) ? kvJson(pre.get(k)) : kvp.get(k, { type: "json" }).catch(() => null));
      const preMark = (pid) => (pre?.has(`mark:${pid}`) ? kvJson(pre.get(`mark:${pid}`)) : undefined);
      const tiles = { map: tilesMap, dirty: false };
      const tileRows = await pooled(roster, 6, async (r) => {
        // An empty button and a bench DJ both cost nothing to draw. Neither
        // has a face and neither has a set worth summarising here, and a tile
        // read is two calls against a ceiling of fifty — a bench of thirty
        // would spend the whole budget saying "nobody has this".
        if (r.empty || r.fixed) {
          return { ...r, cover: null, archive: false, startable: false, onWall: true };
        }
        // A guest that is not live is being saved, not played from here
        // (MC-18 stage 1): no tile read, no Play, the band says what to do.
        if (r.guest && !r.live) {
          return { ...r, cover: null, archive: false, startable: false, onWall: true };
        }
        // A LIVE GUEST (MC-18 stage 4) is read like a DJ's preset — its tile,
        // for the count — and then asked who is on it: `on:` names the DJ and
        // when, `current:` a programme, `ask:` a request's own words. Three KV
        // reads, and never djForPlaylistId, which cannot map a guest.
        if (r.guest) {
          const gpid = r.playlist;
          const [gtile, gslug, on, ask] = await Promise.all([
            !throttle
              ? tileFor(envB, catalogFor(envB, r.catalog), gpid, budget, tiles, { serveStale: true, mark: preMark(gpid) }).catch(() => null)
              : (tiles.map[gpid] ?? null),
            preText(`current:${gpid}`),
            preJson(`on:${gpid}`),
            preJson(`ask:${gpid}`),
          ]);
          return { ...r, cover: null, archive: false, pid: gpid, slug: gslug, on, ask,
            count: gtile?.count ?? null, startable: r.catalog === "spotify", onWall: true };
        }
        if (r.zone === "bench") {
          return { ...r, cover: null, archive: false, startable: false, onWall: false };
        }
        if (r.key === "archive") {
          // No m3u read here any more. Parsing the whole file to count takes
          // and total their seconds fed one line under the cover, and that line
          // is gone — the archive's own page still reads it, where the takes
          // are actually listed.
          // The set parked on it, if there is one — one KV read, and it is
          // what the band should say instead of a standing description. Reads
          // are the plentiful side of the KV allowance; writes were the tight
          // one, and this is not a write.
          const parked = await readStation(env, env.ARCHIVE_M3U_KEY || ARCHIVE.key);
          return { key: r.key, name: r.name, btn: r.btn,
            summary: r.summary, cover: null, archive: true,
            station: parked
              ? { title: parked.title, takes: parked.refs.length }
              : null,
            lastLoaded: null, fresh: false, playingHere: false };
        }
        // Read through whichever service the button is on.
        const pid = configuredPlaylistId(env, r.button);
        const [tile, slug] = await Promise.all([
          // Throttled: the cached tile or nothing — a read would only fail.
          pid && !throttle ? tileFor(envB, catalogFor(envB, r.catalog), pid, budget, tiles, { serveStale: true, mark: preMark(pid) })
            : pid ? (tiles.map[pid] ?? null) : null,
          pid ? preText(`current:${pid}`) : null,
        ]);
        // Count, runtime and the `stale` marker that qualified them went with
        // the meta line; the tile cache still carries all three for the DJ
        // page, and passing them to a renderer that ignores them is how a
        // caption gets added back believing it is wired to something.
        return {
          key: r.key, name: r.name, btn: r.btn, summary: r.summary,
          zone: r.zone, programsBy: r.programsBy, colour: r.colour ?? null,
          // Which service this PRESET is on, for the mark under the name.
          // The catalog belongs to the button, never to the DJ — which is
          // why a benched DJ carries none and why a move can change it.
          catalog: r.catalog ?? null,
          cover: tile?.cover ?? null, archive: false, pid, slug,
          // The count is NOT back on the card — it is here to decide whether
          // the card may offer a Play at all. A swap leaves a button empty,
          // and the grid was inviting a press that the DJ page correctly
          // refuses. It costs nothing: the tile read already carried it, and
          // it was being dropped one line later.
          count: tile?.count ?? null,
          // Edited in Spotify's or Tidal's own app since this server last
          // wrote it. The band says so, because the next set written here
          // takes those tracks with it.
          handEdited: tile?.drifted ?? null,
          // A DJ off the wall, or on a Tidal button: the card keeps its face
          // and loses its Play, because the POST behind that button can only
          // refuse — playback from here is Spotify Connect and nothing else.
          startable: !!pid && r.catalog === "spotify", onWall: !!r.button,
        };
      });

      if (tiles.dirty) await writeTiles(env, tiles.map);
      // The stale tiles are re-read after the page has gone out, on a budget
      // of their own, and written once; the next load finds them fresh. With
      // no request context (the node suite) the refresh runs here instead.
      if (tiles.refresh?.length) {
        const stale = tiles.refresh.map((pid) => [pid, roomRoster(env).find((r) => configuredPlaylistId(env, r.button) === pid)?.catalog ?? "spotify"]);
        const refresh = async () => {
          const later = withBudget(env, { remaining: 40 });
          const fresh = { map: await readTiles(later), dirty: false };
          await pooled(stale, 6, ([pid, catalog]) =>
            tileFor(later, catalogFor(later, catalog), pid, later.__budget, fresh).catch(() => null));
          if (fresh.dirty) await writeTiles(later, fresh.map);
          console.log(`wall:refresh tiles=${stale.length}`);
        };
        if (ctx?.waitUntil) ctx.waitUntil(refresh().catch(() => {}));
        else await refresh();
      }
      watch?.lap("tiles");
      const summaries = await summariesP;
      watch?.lap("shelf");
      // The player gets a short wait, then the page goes out without it,
      // marked pending; the read carries on behind the response.
      const early = await Promise.race([playingP,
        new Promise((r) => setTimeout(() => r(PLAYER_PENDING), WALL_PLAYER_WAIT_MS))]);
      const playing = early === PLAYER_PENDING ? { pending: true } : early;
      watch?.lap(playing?.pending ? "player-pending" : "player");
      if (playing?.pending && ctx?.waitUntil) ctx.waitUntil(playingP);
      // And the two that need the player's answer, started the moment it is
      // known (MC-37 step B). THE NOW BAR (MC-21). Three cases, none of which
      // spends a read this page did not already make. Pending — the player had
      // not answered in 250 ms and the page is going out without it — leaves
      // the bar a skeleton with NO fetch of its own: this page's poll asks
      // /playing at once for a pending page and hands the answer to the bar, so
      // a second fetch from the bar would be the double read Codex found.
      // Otherwise the raw read is in hand and instant.
      const tg = guestFor(env, "tidal");
      const hkeyP = started(tg?.live ? helperKeyFor(env, request, tg.btn, playing?.pending ? undefined : playing,
        { hv: hvP, recs: readingsP }) : null);
      const barP = started(playing?.pending ? null : (async () => {
        const recs = await readingsP;
        if (throttle) return nowAnswer(env, request, null, { recs, throttle, hv: await hvP });
        const pNow = await rawPlayerP.then(roomPlaying).catch(() => ({ unknown: true }));
        return nowAnswer(env, request, pNow, { recs, hv: await hvP, note: await pauseNoteBeside(env, pNow) });
      })());
      // WHAT A LIVE GUEST HOLDS, IN WORDS (MC-18 stage 4): the DJ its record
      // names, the programme's title or the request's own words, and since
      // when, in the house's own clock. The record and the pointers are the
      // door's, written after every verified write; a stale one costs a wrong
      // name for a minute, never a wrong write.
      // The newest set on a guest, as this page draws it: the page's script
      // reloads when /playing reports a newer one (2026-09-13).
      const guestsAt = newestOn(tileRows.filter((t) => t.guest && t.live).map((t) => t.on));
      // The newest ask bound for each live guest, read beside the rest.
      const asksP = guestAsks(env, Object.fromEntries(tileRows.filter((t) => t.guest && t.live)
        .map((t) => [t.catalog, { on: t.on && typeof t.on === "object" ? t.on : null }])));
      for (const t of tileRows) {
        if (!t.guest || !t.live) continue;
        const on = t.on && typeof t.on === "object" && !Array.isArray(t.on) ? t.on : null;
        const dj = on?.dj ? (house(env).djs[on.dj] ?? null) : null;
        const rec = t.slug ? summaries.find((x) => x.id === t.slug) : null;
        // The words behind the set: a request's, matched by its id, or —
        // since 2026-09-27 — Talk's own, which replace_playlist keeps as
        // `ask:` with no request id. Every write clears `ask:`, so one that is
        // there belongs to the set on the guest now.
        const asked = !rec && t.ask?.text && (on?.ref === `request ${t.ask.requestId}` ||
          (on?.ref === "talk" && !t.ask.requestId)) ? String(t.ask.text) : null;
        // The set's own title over those words, when its DJ named it (setwords.js).
        const setNamed = asked ? askSet(t.ask) : null;
        t.holder = {
          djKey: dj && !dj.archiveOnly ? dj.key : null, djName: dj?.name ?? null,
          talk: !dj && on?.ref === "talk", known: !!on,
          title: rec?.title ?? setNamed?.title ?? null, asked,
          loaded: loadedWords(houseClockWords(env, on?.at)),
          open: t.catalog !== "spotify" ? (serviceLink("playlist", t.pid)?.href ?? null) : null,
        };
        t.playingHere = !!(playing && !playing.unknown && t.pid && playing.pid === t.pid);
        delete t.pid; delete t.slug; delete t.on; delete t.ask; delete t.playlist;
      }
      for (const t of tileRows) {
        if (t.archive || t.empty || t.fixed || t.guest || t.zone === "bench") continue;
        // The loaded programme's title is gone from the card; its AGE is what
        // stays, as a marker on the count. `created` is already in the listing
        // metadata, so this costs nothing beyond the lookup that was already
        // happening. An unparseable or missing date is not fresh — absent
        // beats wrong, and a badge is not worth guessing at.
        const rec = t.slug ? summaries.find((x) => x.id === t.slug) : null;
        const at = Date.parse(rec?.created ?? "");
        // The age of the set ON THIS BUTTON, and nothing else. It used to ride
        // along with a count of the DJ's own programmes, and the card only
        // showed it when that count was non-zero — an accident of packaging
        // that would have hidden the mark on a button holding a programme
        // written for somebody else. The count is off the card; the coupling
        // went with it.
        t.fresh = Number.isFinite(at) && Date.now() - at < ROOM_NEW_PROGRAM_MS;
        t.playingHere = !!(playing && !playing.unknown && t.pid && playing.pid === t.pid);
        delete t.pid; delete t.slug;
      }
      if (playing && !playing.unknown) playing.tileName = tileRows.find((t) => t.playingHere)?.name ?? null;

      // No sentence after a swap any more (the owner, 2026-09-05): the wall
      // itself is the answer, and the one thing the sentence carried that the
      // wall cannot show — buttons owed a re-save on the speaker — rides as a
      // count on the Speakers chip — the same count every tab shows, the
      // endless presets a speaker still names for the DJ who left included
      // (the owner, 2026-09-24: the badge was on Speakers and not here).
      const owed = await owedP;
      watch?.lap("owed");
      // A GUEST'S PLAY COMES BACK HERE (MC-18 stage 4), its outcome a code and
      // the guest a number, both checked before a word of either is printed.
      // "ok" says nothing: the band shows what is playing.
      const playedCode = String(url.searchParams.get("played") ?? "");
      const playedGuest = Object.values(house(env).guest ?? {})
        .find((g) => g && String(g.btn) === url.searchParams.get("g")) ?? null;
      const played = playedGuest && ["sent", "stuck", "asleep", "failed", "signedout"].includes(playedCode)
        ? { code: playedCode, name: playedGuest.name,
            on: parseRoomDevices(env).find((d) => d === (url.searchParams.get("on") ?? "")) ?? null }
        : null;
      if (played) played.kind = speakerKind(env, played.on);
      // The asks under the guests' bands, in words; and the music, when it is
      // on none of the bands, said over the wall (2026-09-13).
      const { asks: guestAskRows, sig: asksSig } = await asksP;
      watch?.lap("asks");
      const asks = guestAskRows.map((a) => {
        const iso = Number.isFinite(a.row.created_at) ? new Date(a.row.created_at).toISOString() : null;
        return { btn: a.btn, dj: a.row.dj, djName: house(env).djs[a.row.dj]?.name ?? null, state: a.row.state,
          reason: a.row.decline_reason ?? null,
          at: iso ? atWords(houseClockWords(env, iso)) : null };
      });
      // No line over the wall for music on none of the bands (the owner,
      // 2026-09-24): the now bar, right below, says what is playing and
      // from which preset, and the two said it twice. The readings are
      // already on their way for the bands and the bar.
      const recsNow = await readingsP;
      watch?.lap("readings");
      const barNow = await barP;
      watch?.lap("bar");
      // The one speaker (MC-28): the bar's answer's, or — the page going out
      // before the player answered — the rule without Spotify's read.
      const pickNow = barNow?.pick ?? pickFor(env, request, null, (await hvP).lan);
      watch?.lap("pick");
      // THE GUEST DJ'S BAND (the owner, 2026-09-25: "build it"): what 3 plays
      // if pressed — who, from which set, since when — from the ledger alone.
      let lane = null;
      try {
        const lcfg = parseEndless(env);
        const lp = lcfg?.mode === "live" ? lcfg.presets.find((x) => x.lane) : null;
        if (lp && env.STATION) {
          const lst = await endP;
          const ldj = lst.lane?.dj && lst.lane.ready !== false ? findDj(env, lst.lane.dj) : null;
          lane = { btn: lp.button, playlist: lp.playlist,
            ...(ldj ? { djKey: ldj.key, djName: ldj.name, program: lst.lane.program?.title ?? null, words: lst.lane.words ?? null,
              picked: loadedWords(houseClockWords(env, new Date(Number(lst.lane.since) || Date.now()).toISOString())) } : {}),
            making: !!Object.values(lst.jobs ?? {}).some((j) => j?.btn === lp.button && j?.kind === "fresh" && !j.done) };
        }
      } catch { lane = null; }
      watch?.lap("guest-dj");
      // THE HOUSE DJs (2026-10-24, the owner's A of docs/design/loaded-house:
      // "show request (1-2), guest 3 and then the presets with house DJs"):
      // each house DJ's preset and what a press would do, from the ledger, its
      // log, the playlists' marks and the tuning; no Spotify call. The song is
      // the bar's to say; the playing row only says how long it goes on.
      let houseRows = null;
      try {
        const hcfg = parseEndless(env);
        if (hcfg?.mode === "live" && env.STATION) {
          const hst = await endP;
          const slots = endlessSlots(env, hcfg, hst).sort((a, b) => a.button - b.button);
          if (slots.length) {
            const rows = await logP;
            const pidNow = playing && !playing.unknown ? playing.pid ?? null : null;
            houseRows = await Promise.all(slots.map(async (sl) => {
              const dj = findDj(env, sl.dj);
              const here = !!pidNow && pidNow === sl.playlist;
              const bar = here ? await endlessBar(env, sl.button, null, hst).catch(() => null) : null;
              const mark = here ? null : await preJson(`mark:${sl.playlist}`);
              const tuned = dj ? tuningSummary(env, dj.key) : "";
              return { btn: sl.button, djKey: dj?.key ?? sl.dj, djName: dj?.name ?? sl.dj, here,
                does: here ? (bar?.last ? `The last songs${bar.until ? `: it ends about ${bar.until}` : ""}`
                  : bar?.until ? `Endless until ${bar.until}` : "Endless")
                  // Nothing known of the next press: what the DJ plays (the
                  // owner: "see the different DJs and what music it would be").
                  : nextPressWords(hst, sl.button, rows, Number.isInteger(mark?.n) ? mark.n : null)
                    ?? WHICH[dj?.key]?.field ?? dj?.summary ?? "",
                more: tuned ? `Tuned: ${tuned}` : dj?.key === "vibe" ? vibeHourWords(env) : null };
            }));
          }
        }
      } catch { houseRows = null; }
      watch?.lap("house-djs");
      // Read before the page is drawn, in the order the page asked for them,
      // so each has its lap.
      const quiet = await quietP;
      watch?.lap("curator");
      const hkey = await hkeyP;
      watch?.lap("helper-key");
      const lanBand = await lanBandP;
      watch?.lap("lan-band");
      return roomPage(renderRoom({
        base, notesHref: `/notes/${key}`, now: barNow, lane, house: houseRows, quiet, waits: waiting(env),
        hkey, hflash: helperKeyFlash(env, url),
        defaultDevice: fallbackDevice(env), devices: parseRoomDevices(env), pick: pickNow?.name ?? null,
        playing, tiles: tileRows, owed, talk: talkOn(env), loaded: boxes.length > 0, played, guestsAt, paused: url.searchParams.get("paused"),
        speakers: boxes.map(({ name, slug }) => ({ name, slug })), ...readingsShown(env, recsNow),
        asks, asksSig, lanBand,
      }));
    }

    // The speakers. GET /wiim is the ledger: what every preset should read
    // and which buttons are owed a re-save in the WiiM app since they changed
    // hands. POST /wiim/done records that the owner re-saved one. Nothing
    // under here touches a speaker any more — the table write this page used
    // to prepare detached the preset it renamed (docs/roster.md).
    //
    // Above the picker and the DJ page, which would otherwise read "wiim" as
    // a DJ slug.
    // THE TV PAGE (MC-46 stage 2, tv.js) is this page's reading on a big
    // screen: `/buttons/<key>/tv` takes the same look at the house and draws
    // it for a TV's remote. Its presses are this page's forms, sent back there.
    const speakersPage = url.pathname.match(/^\/buttons\/([A-Za-z0-9_-]{8,128})\/(?:wiim(\/.*)?|(tv))$/);
    if (speakersPage) {
      const key = env.PROGRAM_LIBRARY_KEY;
      if (!key || !sameSecret(speakersPage[1], key)) return notFound();
      const base = `/buttons/${key}`;
      const sub = speakersPage[3] ? "/tv" : speakersPage[2] ?? "";
      // THE PAUSE (MC-20, moved onto the now bar by MC-21 — tasks/done/mc20-speaker-pause.md,
      // tasks/done/mc21-now-bar.md). Spotify only, pause only, and it never starts
      // anything: the keys do that. Two ways in. The now bar's script asks
      // for JSON (Accept: application/json) and redraws in place, so a pause
      // from a DJ's page leaves you on the DJ's page; a plain form gets the
      // 303 back to the Speakers page it always had. EVERY answer on the JSON
      // path is JSON, refusals included — a script handed an HTML page where
      // it expected JSON would call a refusal a success or throw.
      // A KEY PRESSED BY THE HOME HELPER (MC-25 stage 3): any preset on a
      // WiiM — Tidal, the archive, a station — as the remote presses it, for
      // the keys the Spotify path cannot start. A form from the Speakers
      // page; back to it with the outcome. Its read-back is kept, so the
      // block says what the key started.
      if (sub === "/key") {
        if (request.method !== "POST") return roomRefuse(405, "A key is pressed with a POST, from the Speakers page.");
        const origin = request.headers.get("origin");
        if (origin && origin !== "null" && origin !== url.origin) return roomRefuse(403, `This was sent from ${origin}, not from ${url.origin}.`);
        let form = null;
        try { form = await request.formData(); } catch { form = null; }
        const n = Number(form?.get("btn"));
        const box = parseSpeakers(env).find((sp) => sp.name === String(form?.get("device") ?? "")) ?? null;
        if (!box || !Number.isInteger(n) || n < 1 || n > 12) return roomRefuse(400, "That is not a key on one of this house's WiiMs. Nothing was pressed.");
        const code = await helperPress(env, box, n);
        // Back where the press was made: Speakers, Loaded, or a DJ's page.
        const bk = String(form?.get("back") ?? "");
        const djBack = /^dj:([a-z0-9-]{1,40})$/.exec(bk)?.[1] ?? null;
        const page = bk === "loaded" ? base : bk === "tv" ? `${base}/tv` : djBack && (djBack === "archive" || house(env).djs[djBack]) ? `${base}/${djBack}` : `${base}/wiim`;
        return new Response(null, { status: 303, headers: {
          location: `${page}?hk=${code}&k=${n}&kon=${encodeURIComponent(box.slug)}`,
          "cache-control": "no-store",
          // A key pressed on a speaker picks it, as a Play does.
          ...(code === "ok" ? { "set-cookie": pickCookie(box.name) } : {}) } });
      }
      if (sub === "/transport") {
        const json = /application\/json/.test(request.headers.get("accept") ?? "");
        const refuse = (status, code, why) => json
          ? new Response(JSON.stringify({ ok: false, code, why }), { status, headers: {
            "content-type": "application/json; charset=utf-8", "cache-control": "no-store",
            "x-content-type-options": "nosniff" } })
          : roomRefuse(status, why);
        if (request.method !== "POST") return refuse(405, "method", "Pause takes a POST, from the house's own pages.");
        // The form path serves clients that send no Origin; the JSON path is
        // only ever a fetch from our own page, which always sends one.
        const origin = request.headers.get("origin");
        if (json ? origin !== url.origin : origin && origin !== "null" && origin !== url.origin) {
          return refuse(403, "origin", `This was sent from ${origin ?? "nowhere"}, not from ${url.origin}.`);
        }
        let form = null;
        try { form = await request.formData(); } catch { form = null; }
        const verb = String(form?.get("do") ?? "");
        // PAUSE, OR PLAY AGAIN WHAT THE PAUSE STOPPED. Never Spotify's resume:
        // there was one, and it went with the "paused" state (see
        // roomPlaying), because on a speaker that had moved to Tidal it would
        // have taken the room away from Tidal and called that un-pausing.
        // "again" is a fresh start of the set the bar's pause wrote down —
        // what tapping that key does — and only from the bar's script.
        if (verb !== "pause" && !((verb === "again" || verb === "move" || verb === "next" || verb === "prev" || verb === "hpause" || verb === "hplay" || verb === "hnext" || verb === "hprev" || verb === "hmove" || verb === "hkey" || verb === "vol" || verb === "album") && json)) return refuse(400, "verb", "The form must say pause.");
        const boxes = parseSpeakers(env);
        const wanted = String(form?.get("device") ?? "").trim();
        // A WiiM, or since 2026-09-23 any other speaker the play form may
        // name (an Echo): the pause is Spotify's either way.
        const other = otherRooms(env).find((n) => n === wanted) ?? null;
        const box = boxes.find((sp) => sp.name === wanted) ?? (other ? { name: other, slug: speakerSlug(other) } : null);
        if (!box) {
          return refuse(400, "device", `The speakers this house named are ${[...boxes.map((b) => b.name), ...otherRooms(env)].join(", ") || "none"}; ` +
            `"${wanted.slice(0, 60)}" is not one of them. Nothing was sent.`);
        }
        const allowed = parseRoomDevices(env);
        if (!allowed.includes(box.name)) {
          return refuse(400, "device", `"${box.name}" is not one of the configured speakers (${allowed.join(", ")}). Nothing was sent.`);
        }
        // A PRESET PRESSED AGAIN FROM THE BAR (the owner, 2026-10-10: Pub Rock
        // stopped on the Pro Plus, Spotify had let go, and the disc was dim).
        // The helper presses the preset the stopped song came from, as the
        // Speakers tab's key does; never Spotify's resume, which plays the
        // account's last session (measured 2026-09-29). A WiiM and 1-12 only.
        if (verb === "hkey") {
          const n = Number(form?.get("btn"));
          const code = !boxes.some((sp) => sp.name === box.name) ? "not-wiim"
            : !Number.isInteger(n) || n < 1 || n > 12 ? "failed" : await helperPress(env, box, n);
          return new Response(JSON.stringify({ ok: code === "ok", code }), { status: 200, headers: {
            "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff",
            // A key pressed on a speaker picks it, as everywhere.
            ...(code === "ok" ? { "set-cookie": pickCookie(box.name) } : {}) } });
        }
        // PAUSE AND PLAY BY THE HOME HELPER (MC-25 stage 2): a WiiM playing
        // something that is not Spotify, which only the helper on the LAN can
        // reach. Not Spotify's, so no quota; a WiiM only; the helper takes
        // "pause" and "resume" and nothing it is not told here.
        // And the next song and the one before (2026-11-16, the owner: no
        // Skip on a Tidal preset): the WiiM's own, through the helper.
        if (verb === "hpause" || verb === "hplay" || verb === "hnext" || verb === "hprev") {
          let hcode = "failed";
          if (!boxes.some((sp) => sp.name === box.name)) hcode = "not-wiim";
          else {
            try {
              const out = await station(env, "helper-command", { cmd: { hpause: "pause", hplay: "resume", hnext: "next", hprev: "prev" }[verb], speaker: box.name });
              hcode = out?.ok ? "ok" : ["helper-off", "timeout", "unreachable"].includes(out?.code) ? out.code
      // "no-answer" (the helper, since 2026-11-19): sent to the speaker, which
      // did not answer in time. Like a timeout, it may still have happened.
      : out?.code === "no-answer" ? "timeout" : "failed";
              // Its read-back is the freshest word on that speaker: kept, so the
              // bar's next look says paused or playing at once.
              const one = out?.reading ? parseHelperReading(env, { speakers: [out.reading] }) : null;
              if (one) await station(env, "helper-merge", { speakers: one });
            } catch { hcode = "failed"; }
          }
          return new Response(JSON.stringify({ ok: hcode === "ok", code: hcode }), { status: 200, headers: {
            "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
        }
        // VOLUME, A STEP AT A TIME (the owner, 2026-11-19: − and + on the
        // now bar's panel). A WiiM's volume, or the receiver's behind it, by
        // the home helper; another speaker's (an Echo) by Spotify, only while
        // Spotify plays there. Never a level asked for: a step from where it
        // is, so no tap can make a room loud at once.
        if (verb === "vol") {
          const dir = String(form?.get("dir") ?? "");
          const answer = (code, vol = null) => new Response(JSON.stringify({ ok: code === "ok", code, ...(vol ? { vol } : {}) }), { status: 200, headers: {
            "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
          if (dir !== "up" && dir !== "down") return answer("failed");
          if (boxes.some((sp) => sp.name === box.name)) {
            let code = "failed", vol = null;
            try {
              const out = await station(env, "helper-command", { cmd: "vol", dir, speaker: box.name });
              code = out?.ok ? "ok" : ["helper-off", "timeout", "unreachable", "fixed", "off"].includes(out?.code) ? out.code
                : out?.code === "no-answer" ? "timeout" : "failed";
              const one = out?.reading ? parseHelperReading(env, { speakers: [out.reading] }) : null;
              if (one) { await station(env, "helper-merge", { speakers: one }); vol = one[box.name]?.vol ?? null; }
            } catch { code = "failed"; }
            return answer(code, vol);
          }
          if (await throttledUntil(env)) return answer("throttled");
          const envV = withBudget(env, { remaining: 4 });
          let st = null;
          try { st = await playerState(envV); } catch { return answer("failed"); }
          if (!st?.device || st.is_playing !== true || foldName(st.device.name) !== foldName(box.name)) return answer("gone");
          if (st.device.supports_volume === false || !Number.isInteger(st.device.volume_percent)) return answer("fixed");
          const to = Math.min(100, Math.max(0, st.device.volume_percent + (dir === "up" ? 5 : -5)));
          try {
            await spotify(envV, "PUT", "/me/player/volume", { params: { volume_percent: to, device_id: st.device.id } });
          } catch (err) { return answer(err?.status === 429 ? "throttled" : "failed"); }
          return answer("ok", { by: "spotify", level: to });
        }
        // THE RADIO MOVES (the owner, 2026-10-03). Only Spotify moves between
        // speakers, but a station saved under the same name on the other WiiM
        // is the same station, and live radio has no place in it to lose. The
        // helper presses that key there, then pauses the WiiM it came from —
        // in that order, so a press that fails leaves the radio where it was.
        // The station is the helper's reading of `from` (getMetaInfo's
        // subtitle, "KQED-FM"), the key the target's own preset table. No
        // name on both, no move: "stays". CODEX'S REVIEW (2026-10-09): the bar
        // says which station it saw, and a source that reads another one now
        // is not moved ("changed"); a target whose key started some other
        // station leaves the source playing ("mismatch"); and the source must
        // be a speaker the pages may name, as the target must.
        if (verb === "hmove") {
          const src = boxes.find((sp) => sp.name === String(form?.get("from") ?? "")) ?? null;
          const saw = String(form?.get("station") ?? "").trim();
          let out;
          if (!src || !allowed.includes(src.name) || !boxes.some((sp) => sp.name === box.name)) out = { code: "not-wiim" };
          else if (src.name === box.name) out = { code: "here" };
          else {
            const hv = helperViewOf(env, await helperGot(env));
            const r = hv.lan?.speakers?.[src.name];
            const btn = r?.state === "play" && r.station
              ? stationKey((await readReadings(env, [box]))[box.slug]?.presets, r.station) : null;
            if (!hv.lan?.hands) out = { code: "helper-off" };
            else if (saw && !sameStation(saw, r?.state === "play" ? r.station : null)) out = { code: "changed" };
            else if (!btn) out = { code: "stays", ...(r?.station ? { station: r.station } : {}) };
            else {
              const pressed = await helperCommand(env, { cmd: "key", n: btn, speaker: box.name });
              if (pressed.code !== "ok") out = { code: pressed.code, station: r.station, btn };
              else if (pressed.heard?.station && !sameStation(pressed.heard.station, r.station)) {
                out = { code: "mismatch", station: r.station, btn, heard: pressed.heard.station };
              } else {
                out = { code: (await helperPause(env, src)) === "ok" ? "ok" : "both", station: r.station, btn };
              }
            }
          }
          return new Response(JSON.stringify({ ok: out.code === "ok", ...out }), { status: 200, headers: {
            "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
        }
        const throttle = await throttledUntil(env);
        if (throttle) {
          return refuse(503, "throttled",
            `Spotify is limiting this account's requests for about ${waitWords(minutesLeft(throttle))} ` +
            "more (quota exceeded), so this site cannot pause a speaker until then. Nothing was sent.");
        }
        // PAUSE THE SPEAKER THE PAGE NAMED, NOT WHATEVER SPOTIFY HOLDS. A bare
        // PUT /me/player/pause stops Spotify's active device; the bar can be
        // minutes old on a page that does not poll, and a pause pressed on a
        // bar saying Ultra must never stop the Pro Plus. So read the player
        // fresh: if Spotify is not playing on the named speaker any more,
        // nothing is sent ("gone"); if it is, the pause names that device.
        // The verbs themselves are transport.js's (MC-38 stage 3), shared with
        // house radio's door.
        let code = "ok";
        let noted = null;
        if (verb === "again") {
          ({ code } = await playAgainOn(env, box));
        } else if (verb === "next" || verb === "prev") {
          ({ code } = await skipOn(env, ctx, box, verb));
        } else if (verb === "move") {
          ({ code } = await moveOn(env, box));
        } else if (verb === "album") {
          // PLAY THE ALBUM (the song menu, 2026-12-13): the playing song's
          // album, named by the page from the house's own answer.
          ({ code } = await albumOn(env, box, form?.get("album")));
          return new Response(JSON.stringify({ ok: code === "ok" || code === "sent", code }), { status: 200, headers: {
            "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
        } else {
          ({ code, noted } = await pauseOn(env, box, boxes));
        }
        if (json) {
          // An accepted pause answers with what the bar now says, so it can
          // say it at once rather than after Spotify's read catches up.
          const paused = noted ? pausedFor(env, noted) : null;
          return new Response(JSON.stringify({ ok: code === "ok", code, ...(paused ? { paused } : {}) }), { status: 200, headers: {
            "content-type": "application/json; charset=utf-8", "cache-control": "no-store",
            "x-content-type-options": "nosniff" } });
        }
        return new Response(null, { status: 303, headers: {
          location: `${base}/wiim?tp=${code}&tdo=${verb}&ton=${encodeURIComponent(box.slug)}`,
          "cache-control": "no-store" } });
      }
      if (sub === "" || sub === "/" || sub === "/tv") {
        if (request.method !== "GET") return roomRefuse(405, "The speakers page only answers GET.");
        // A KEY'S PLAY, BACK FROM ITS 303 (MC-19): parsed first, because a
        // flash that parses is the one request that bypasses the checklist
        // below — the tap's outcome is seen where the tap was made — and
        // reads the player fresh rather than from the ten-second memo, so the
        // block shows the set that just started. Stage 6 of MC-18 deletes the
        // checklist with the ledger, and this carve-out with it.
        const kp = presetFlash(env, url);
        const tp = transportFlash(env, url);
        // OPTION A (2026-09-13, the owner's choice from the layouts canvas):
        // what each speaker is playing, and what they hold. The re-save
        // checklist that took the page over went in stage 6 (2026-09-26).
        {
          const boxes = parseSpeakers(env);
          const throttle = await throttledUntil(env);
          // What the Requests keys hold, read beside the player (house.js).
          const requestLinesP = boxes.length ? requestKeyLines(env).catch(() => ({})) : Promise.resolve({});
          const [pRead, recs] = await Promise.all([
            throttle ? Promise.resolve({ unknown: true, throttled: true })
              // The house's kept answer (MC-29). A flash of either kind
              // reads fresh: after a pause or a key it may still say playing.
              // So does a program just started from the TV's Shelf, or music
              // just moved from the TV page (MC-46).
              : housePlayer(withBudget(env, { remaining: 4 }), { fresh: !!(kp || tp || (sub === "/tv" &&
                (url.searchParams.get("sp") || url.searchParams.get("mv")))), deadlineMs: PLAYER_DEADLINE_MS })
                .then(roomPlaying).catch(() => ({ unknown: true })),
            readReadings(env, boxes),
          ]);
          // A PAUSE SPOTIFY JUST ACCEPTED IS A PAUSE (2026-09-22, measured in
          // the room). This landing reads the player fresh a fraction of a
          // second after the transport route's PUT returned 2xx, and Spotify's
          // own answer lags its acknowledgement: the phone landed here within
          // the same second, was told "playing", drew the disc and the
          // scrolling track, and the thirty-second poll corrected it a minute
          // later — which the owner read as "the second press worked". curl
          // never caught it; it waits for the whole round trip before it
          // fetches. So on a landing from an accepted pause the speaker it
          // named is drawn quiet from the acceptance, not from the read. ONLY
          // that speaker: Spotify playing somewhere else is still said. And
          // the page re-checks once at three seconds (data-paused), so if
          // Spotify did not pause after all, the truth shows in three
          // seconds and not sixty.
          const justPaused = tp && tp.code === "ok" && tp.verb === "pause" ? tp.box : null;
          const fold = foldName;
          const p = justPaused && pRead && !pRead.unknown && pRead.device && fold(pRead.device) === fold(justPaused.name)
            ? null : pRead;
          // The flash names the key as that speaker holds it; failing a
          // reading, by its number.
          const flash = kp ? { code: kp.code, btn: kp.btn, on: kp.box.name, kind: speakerKind(env, kp.box.name),
            name: recs[kp.box.slug]?.presets?.find((x) => x.btn === kp.btn)?.name || `preset ${kp.btn}` } : null;
          // Where the music is from, as the Loaded tab would say it: a preset
          // by its number and name, or where else it is playing from.
          const roster = roomRoster(env);
          const onBand = p?.pid ? roster.find((r) => r.zone === "wall" && r.btn && (
            (r.guest && r.live && r.playlist === p.pid) ||
            (r.key && r.button && configuredPlaylistId(env, r.button) === p.pid))) ?? null : null;
          // Or a key of the playing speaker's own (MC-19 stage 3b): the block
          // says "From preset 5 (Hank)" for a set a key holds, as the poll will.
          const onKey = !onBand && p?.pid ? speakerPresetFor(env, recs, p) : null;
          let onPreset = onBand ? { btn: onBand.btn, name: onBand.name } : onKey;
          // THE ENDLESS PRESETS (MC-24): filled, since the app fills them; named
          // for who is on each now; and owed a save on a speaker whose reading
          // still says the DJ who left.
          const ecfg = parseEndless(env);
          let endlessKeys = {};
          let laneLine = {};
          if (ecfg?.mode === "live" && env.STATION) {
            try {
              const est = await endlessLoad(env);
              laneLine = laneKeyLine(env, ecfg, est);
              const slots = endlessSlots(env, ecfg, est);
              const owed = endlessOwed(env, slots, recs);
              endlessKeys = Object.fromEntries(slots.map((x) => [x.button, { name: x.name,
                owed: owed.find((o) => o.btn === x.button)?.speakers.map((sp) => sp.slug) ?? [] }]));
              const slot = onPreset && p?.pid ? slots.find((x) => x.button === onPreset.btn && x.playlist === p.pid) : null;
              if (slot) onPreset.name = slot.name;
              // An endless preset's own playlist on a speaker with no key for
              // it — the Echo, or a reading gone stale — is still that preset.
              const own = !onPreset && p?.pid ? slots.find((x) => x.playlist === p.pid) : null;
              if (own) onPreset = { btn: own.button, name: own.name };
              if (onPreset && pastTheList(est, onPreset.btn, p?.uri)) onPreset.autoplay = true;
            } catch { endlessKeys = {}; }
          }
          const archiveTile = roster.find((r) => r.archive || r.key === "archive") ?? null;
          // A HOUSE WITH NO WIIM ADDRESSES (a door-made house, MC-31's trial,
          // 2026-10-17: the page showed only what was playing and called the
          // Pro Plus "not a WiiM"): its speakers are the ones chosen at setup,
          // and its keys the house's own Spotify presets, which play over
          // Spotify Connect with nothing read from the speaker.
          const houseKeys = !boxes.length;
          const shownSpeakers = houseKeys
            ? wiimNames(env).map((name) => ({ name, slug: speakerSlug(name) }))
            : boxes.map(({ name, slug }) => ({ name, slug }));
          // THE NOW BAR, FILLED HERE (MC-21). This route has already read the
          // player, so its bar is right at paint and asks /playing for
          // nothing — where a skeleton would flash a placeholder and then
          // spend a SECOND player read on one view. The shape is the one
          // /playing answers in, because the page script updates the same bar
          // from that route on the poll.
          const barNow = await nowAnswer(env, request, throttle ? null : p, { recs, throttle,
            note: throttle ? null : await pauseNoteBeside(env, pRead?.unknown ? pRead : p) });
          // ENDLESS, SAID ON THE BLOCK (the owner, 2026-10-13): the answer's
          // own preset decides it (endlessNamed), as the poll reads it. It
          // names the guest DJ's lane as the poll does too — "From Guest DJ ·
          // Dutch · endless", not the speaker's saved name for 3 ("Endless ·
          // endless").
          const np = onPreset && barNow.state === "playing" && barNow.preset?.btn === onPreset.btn ? barNow.preset : null;
          if (sub === "/tv") {
            // THE ROOM THIS SCREEN SHOWS: the one its chip named (which is a
            // choice, kept as every page keeps one); the one a press just
            // named; else the house's one speaker, as every page reads it.
            const names = [...new Set([...shownSpeakers.map((sp) => sp.name), ...parseRoomDevices(env)])];
            const rooms = names.map((name) => ({ name, slug: speakerSlug(name), wiim: shownSpeakers.some((sp) => sp.name === name) }));
            const bySlug = (x) => (x ? rooms.find((r) => r.slug === String(x)) ?? null : null);
            const chosen = bySlug(url.searchParams.get("room"));
            const room = chosen ?? bySlug(url.searchParams.get("kon")) ?? rooms.find((r) => r.name === barNow.pick?.name) ??
              rooms.find((r) => r.name === fallbackDevice(env)) ?? rooms[0] ?? null;
            if (room) room.other = !room.wiim;
            // The version line at the foot of the rooms screen (2026-11-17),
            // asked beside the reads below, not after them.
            const verP = versionLine(env).catch(() => null);
            // Whose set is on each requests preset, for its tile.
            const holders = houseKeys ? {} : await guestHolders(env).catch(() => ({}));
            const reqDj = Object.fromEntries(Object.values(holders).filter((h) => h?.guest?.btn && h.on?.dj)
              .map((h) => [h.guest.btn, findDj(env, h.on.dj)?.name ?? null]).filter(([, n]) => n));
            // The house's own Spotify presets, for a room with no keys of its
            // own to read: an Echo, or every room of a house that reads none.
            // For an Echo only the presets the house fills (requests, the
            // DJs' endless ones), not a number an old alias still points at.
            const ownRows = houseKeys ? (await ownPresetRows(env, endlessKeys)).map((k) => ({ btn: k.btn, name: k.name, sub: k.eyebrow }))
              : room && !room.wiim ? ownPresetKeys(env, endlessKeys)
                .filter((k) => !/was button/.test(presetOnFile(env, k.btn)?.via ?? "was button"))
                .map((k) => (k.endless ? { btn: k.btn, name: k.name, sub: "Endless" }
                  : { btn: k.btn, name: "Requests", sub: reqDj[k.btn] ?? "Spotify", who: reqDj[k.btn] ?? null })) : null;
            const hflash = helperKeyFlash(env, url);
            // What a program started from the TV's Shelf, or a turn of the
            // dials there, came to: a code of ours, said in the band.
            const sp = /^(ok|jumbled|sent|asleep|failed|throttled|gone|no|fav-(?:ok|sent|asleep|failed|throttled))$/.exec(url.searchParams.get("sp") ?? "")?.[0] ?? null;
            const tn = /^(applied|saved|store|saved-[a-z-]{1,20})$/.exec(url.searchParams.get("tn") ?? "")?.[0] ?? null;
            // What was said to TV Bro's voice search, and what the house did.
            let voice = null;
            const vs = /^[a-f0-9]{16}$/.exec(url.searchParams.get("vs") ?? url.searchParams.get("vx") ?? "")?.[0] ?? null;
            if (vs) { try { voice = await programsKV(env).get(`tvsaid:${vs}`, { type: "json" }); } catch { voice = null; } }
            // The TV's home names no DJ for what is said next (tvdj.js).
            const version = await verP;
            const tvRes = roomPage(renderTv({
              canTune: !!env.HOUSE, tz: env.HOUSE_TZ ?? null, hours24: String(env.HOUSE_CLOCK ?? "").trim() === "24", version, talk: talkOn(env) && inTvApp(request.headers.get("user-agent")),
              shelf: sp ? { code: sp, on: room?.name ?? "" } : null, tune: tn, voice,
              base, rooms, room, now: barNow, lan: barNow.lan ?? null, endlessKeys, ownKeys: ownRows, reqDj,
              hueOf: (k) => findDj(env, k)?.colour ?? null,
              keyLines: { ...(await requestLinesP), ...laneLine },
              playable: playableKeys(env, boxes, recs), ...readingsShown(env, recs),
              fills: roster.filter((r) => r.guest && r.live).map((r) => r.btn),
              hflash, flash: hflash || !kp ? null : { code: kp.code, on: kp.box.name,
                name: (ownRows ?? []).find((k) => k.btn === kp.btn)?.name ?? flash?.name ?? `preset ${kp.btn}` },
            }), chosen ? { headers: { "set-cookie": pickCookie(chosen.name) } } : {});
            tvRes.headers.append("set-cookie", tvDjClear);
            return tvRes;
          }
          return roomPage(renderSpeakersNow({
            now: barNow, justPaused: justPaused?.slug ?? null, held: barNow.paused ?? null,
            lan: barNow.lan ?? null,
            hflash: helperKeyFlash(env, url),
            base, speakers: shownSpeakers,
            ownKeys: houseKeys ? await ownPresetRows(env, endlessKeys) : null,
            // The invite is to a first DJ preset (MC-40): no number is named,
            // since the owner picks any free one on that page.
            setupHref: houseKeys && env.SETUP_KEY && !parseEndless(env)?.presets?.length ? "/setup/dj-preset" : null,
            playing: p ? { ...p, from: onPreset ? `${onPreset.autoplay ? "Spotify's pick, after " : ""}${np?.lane ? np.name : `preset ${onPreset.btn} (${onPreset.name})`}` : await playingFromFor(env, p),
              onPreset: !!onPreset, ...(np?.endless && !onPreset.autoplay ? { endless: true } : {}) } : null,
            playable: playableKeys(env, boxes, recs), endlessKeys,
            keyLines: { ...(await requestLinesP), ...laneLine },
            rooms: parseRoomDevices(env), others: otherRooms(env).filter((n) => !shownSpeakers.some((sp) => sp.name === n)),
            loaded: !houseKeys,
            tflash: tp ? { code: tp.code, verb: tp.verb, on: tp.box.name } : null,
            ...readingsShown(env, recs),
            fills: roster.filter((r) => r.guest && r.live).map((r) => r.btn),
            archive: archiveTile ? { btn: archiveTile.btn, name: archiveTile.name } : null,
            names: Object.fromEntries(roster.filter((r) => r.zone === "wall" && r.btn && (r.guest || r.key) &&
              r.key !== "archive").map((r) => [r.btn, r.name])),
            // The one speaker (MC-28, pickFor): its block is the picked one.
            defaultDevice: fallbackDevice(env),
            flash, pick: barNow.pick?.name ?? null,
            // The Spotify sign-in, said here while it is due (stage 0b).
            login: await spotifyLogin(env),
            ...(await tabState(env)),
          }));
        }
      }
      return notFound();
    }

    // The picker, and the swap it performs. GET shows one button and who
    // could be on it; POST to the same address does it, and 303s back to the
    // grid — so a refresh cannot repeat a write that has no undo.
    //
    // It sits ABOVE the DJ page's route, which would otherwise match "wall"
    // as a DJ slug and 404 in the wrong words.
    // WHAT THE SPEAKERS HOLD (2026-09-13, the owner: "how do I get the preset
    // page to show what is actually the reality on the WiiM presets?"). The
    // Worker cannot reach a speaker, so the "Read WiiM Presets" shortcut on a
    // phone at home asks each one (GetKeyMapping — a read) and posts what it
    // answered here. GET /readings is the page: the last reading per speaker,
    // and the recipe. GET /readings/ask.xml is the question the shortcut puts
    // to a speaker, served so nobody types XML into a phone. POST
    // /readings/<speaker> keeps a reading, stamped with the server's own time,
    // and answers in words for the phone to show. Nothing here writes to a
    // speaker, and no reading ticks the re-save ledger. Above the DJ page's
    // route, which would read "readings" as a DJ slug.
    const readingsRoute = url.pathname.match(/^\/buttons\/([A-Za-z0-9_-]{8,128})\/readings(?:\/(ask\.xml|[a-z0-9-]{1,40}))?$/);
    if (readingsRoute) {
      const key = env.PROGRAM_LIBRARY_KEY;
      if (!key || !sameSecret(readingsRoute[1], key)) return notFound();
      const base = `/buttons/${key}`;
      const what = readingsRoute[2] ?? null;
      const boxes = parseSpeakers(env);
      const plain = (status, text) => new Response(text, {
        status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store",
          "x-content-type-options": "nosniff", "x-robots-tag": "noindex, nofollow" } });
      if (!what) {
        if (request.method !== "GET") return roomRefuse(405, "This page only answers GET.");
        const { readings } = readingsShown(env, await readReadings(env, boxes));
        let site;
        try { site = programBaseUrl(env); } catch { site = url.origin; }
        const guests = Object.fromEntries(house(env).buttons.filter((b) => b.guest).map((b) => [b.btn, b.name]));
        return roomPage(renderReadings({
          base, origin: site, speakers: boxes, readings, guests,
          control: { port: CONTROL_PORT, path: CONTROL_PATH, action: READ_ACTION },
          ...(await tabState(env)), tidal: unseenWords(env).tidal,
        }));
      }
      if (what === "ask.xml") {
        if (request.method !== "GET") return roomRefuse(405, "The question only answers GET.");
        return new Response(READ_ENVELOPE, { headers: { "content-type": "text/xml; charset=utf-8",
          "cache-control": "no-store", "x-content-type-options": "nosniff" } });
      }
      const box = boxes.find((sp) => sp.slug === what);
      if (!box) {
        return plain(404, `No speaker called "${what}" in this house` +
          (boxes.length ? ` — it has ${boxes.map((sp) => sp.slug).join(" and ")}.` : ", which names none."));
      }
      if (request.method !== "POST") {
        return plain(405, "A reading is sent here with POST, by the Read WiiM Presets shortcut. " +
          `The recipe is at ${base}/readings.`);
      }
      const sentFrom = request.headers.get("origin");
      if (sentFrom && sentFrom !== "null" && sentFrom !== url.origin) {
        return plain(403, `A reading comes from the shortcut, not from ${sentFrom}.`);
      }
      const size = Number(request.headers.get("content-length") ?? 0);
      let text = "";
      if (!(size > READING_MAX_BYTES)) { try { text = await request.text(); } catch { text = ""; } }
      if (size > READING_MAX_BYTES || text.length > READING_MAX_BYTES) {
        return plain(413, `${box.name}: that is bigger than a preset table (${READING_MAX_BYTES / 1024} KB at most).`);
      }
      const kept = await keepReading(env, box, text);
      if (kept.bad) return plain(400, `${box.name}: ${kept.bad} Check that the shortcut sends the speaker's answer as the request body.`);
      if (!kept.ok) return plain(500, `${box.name}: the reading could not be kept. Run the shortcut again.`);
      return plain(200, readingWords(box.name, kept.presets, atWords(houseClockWords(env, kept.at)) ?? "just now"));
    }

    // THE METER'S OWN ADDRESS (MC-18 stage 4): /buttons/<key>/use, so it
    // outlives the Speakers route when that goes (stage 6). No tab yet — the
    // Speakers tab stays lit on it.
    // Above the DJ page's route, which would read "use" as a DJ slug.
    const usePage = url.pathname.match(/^\/buttons\/([A-Za-z0-9_-]{8,128})\/use$/);
    if (usePage) {
      const key = env.PROGRAM_LIBRARY_KEY;
      if (!key || !sameSecret(usePage[1], key)) return notFound();
      if (request.method !== "GET") return roomRefuse(405, "The use page only answers GET.");
      return roomPage(renderUse({ base: `/buttons/${key}`, calls: await spotifyCalls(env),
        kv: await kvOps(env), plays: await playsStats(env), ...(await tabState(env)), tidal: unseenWords(env).tidal }));
    }
    // THE SONGS PLAYED, AS A FILE (plays.js, 2026-12-03): the house's own
    // list for a spreadsheet, the newest first, in the house's own time; a
    // year alone, by the house's clock, with ?year=2026. Made by the ledger a
    // page at a time and handed on unread, so it is whole at any length.
    const playsCsvPage = url.pathname.match(/^\/buttons\/([A-Za-z0-9_-]{8,128})\/plays\.csv$/);
    if (playsCsvPage) {
      const key = env.PROGRAM_LIBRARY_KEY;
      if (!key || !sameSecret(playsCsvPage[1], key)) return notFound();
      if (request.method !== "GET") return roomRefuse(405, "The list only answers GET.");
      const year = /^20\d\d$/.test(url.searchParams.get("year") ?? "") ? Number(url.searchParams.get("year")) : 0;
      try {
        return new Response(await playsFile(env, { tz: houseTz(env), year }), { headers: {
          "content-type": "text/csv; charset=utf-8", "cache-control": "no-store",
          "content-disposition": `attachment; filename="songs-played${year ? `-${year}` : ""}.csv"`,
          "x-robots-tag": "noindex", "referrer-policy": "no-referrer" } });
      } catch { return roomRefuse(503, "The list could not be read just now."); }
    }

    // THE HOUSE RULES (2026-09-26): docs/house-rules.md, in the app. From the
    // Speakers tab's footer, like Use; the Speakers tab stays lit on it.
    const rulesPage = url.pathname.match(/^\/buttons\/([A-Za-z0-9_-]{8,128})\/rules$/);
    if (rulesPage) {
      const key = env.PROGRAM_LIBRARY_KEY;
      if (!key || !sameSecret(rulesPage[1], key)) return notFound();
      if (request.method !== "GET") return roomRefuse(405, "The house rules page only answers GET.");
      // Its version on the last line, the one a problem report asks for
      // (2026-11-05), and GitHub's beside it (2026-11-17).
      const [facts, tabs, version] = await Promise.all([rulesFacts(env), tabState(env), versionLine(env).catch(() => null)]);
      return roomPage(renderRules({ base: `/buttons/${key}`, md: RULES_MD, facts, ...tabs, version }));
    }

    // WHAT TO SAY (2026-11-08): Talk and maple crate, with this house's own
    // examples (alexa-say.js). From the Talk tab; a house with neither has none.
    const sayPage = url.pathname.match(/^\/buttons\/([A-Za-z0-9_-]{8,128})\/say$/);
    if (sayPage) {
      const key = env.PROGRAM_LIBRARY_KEY;
      const crate = !!(env.ALEXA_SECRET && env.ALEXA_SKILL_ID);
      // Every house has the TV page, so every house has this page (its TV card).
      if (!key || !sameSecret(sayPage[1], key)) return notFound();
      if (request.method !== "GET") return roomRefuse(405, "The What to say page only answers GET.");
      return roomPage(renderSay({ base: `/buttons/${key}`, ...(await tabState(env)), talk: talkOn(env), unseen: unseenWords(env),
        tv: { address: `${url.origin}/buttons/${key}/tv/say?q=[query]`, page: `${url.origin}/buttons/${key}/tv`, djs: house(env).roster.map((d) => d.key),
          room: parseRoomDevices(env).find((n) => n !== fallbackDevice(env) && !/^everywhere$/i.test(n)) ?? null },
        alexa: crate ? { acts: alexaActs(env) } : null, examples: crate ? sayExamples(env) : null,
        // Talk's presses (MC-39), in a house with WiiMs.
        presses: parseSpeakers(env).length > 0 }));
    }

    // RECONNECT SPOTIFY (MC-31 stage 0b, 2026-10-16; spotify-login.js). The
    // page, from the Speakers tab's footer; its Reconnect, a plain link and
    // not a form, because the pages' form-action 'self' would stop a form's
    // redirect to Spotify; and the way back, at one fixed address with no key
    // in it, which is why it is guarded by the one-use state instead.
    const spotifyPage = url.pathname.match(/^\/buttons\/([A-Za-z0-9_-]{8,128})\/spotify(\/connect)?$/);
    // RECONNECT IS THE OWNER'S where the house has a setup door (Codex,
    // 2026-10-17): the page key is the family's and can leak, and with it a
    // stranger could bind their own Spotify to a house that has no account
    // recorded, or spend a KV write per hit on the way to Spotify. The page
    // itself stays the family's. A house with no setup door keeps the page
    // key and the same-account rule alone.
    const reconnectOk = async () => !setupOpen(env) || await isOwner(env, request);
    if (spotifyPage) {
      const key = env.PROGRAM_LIBRARY_KEY;
      if (!key || !sameSecret(spotifyPage[1], key)) return notFound();
      if (request.method !== "GET") return roomRefuse(405, "The Spotify page only answers GET.");
      const mine = await reconnectOk();
      if (spotifyPage[2]) {
        if (!mine) return new Response(null, { status: 303, headers: { location: "/setup", "cache-control": "no-store" } });
        // A house with no Spotify app yet, or a start that fails, gets a page
        // with a way back, never a bare 500 (Codex, 2026-10-17).
        let to;
        try { to = await startLogin(env, url.origin, { back: url.searchParams.get("from") === "setup" ? "setup" : null }); } catch {
          return roomPage(renderRefusal({ why: env.SPOTIFY_CLIENT_ID
            ? "The house could not start Spotify's sign-in just now. Nothing changed: try again in a minute."
            : "This house has no Spotify app yet: its Client ID, from Spotify's developer dashboard, comes first.",
          back: `/buttons/${key}/spotify`, backLabel: "Spotify" }), { status: 503, headers: { "cache-control": "no-store" } });
        }
        return new Response(null, { status: 302, headers: { location: to, "cache-control": "no-store" } });
      }
      let flash = null;
      try { flash = JSON.parse(url.searchParams.get("said") ?? "null"); } catch { flash = null; }
      return roomPage(renderSpotify({ base: `/buttons/${key}`, login: await spotifyLogin(env),
        flash: flash && typeof flash === "object" ? flash : null, callback: mine ? callbackUrl(env, url.origin) : "",
        reconnect: mine, ready: !!env.SPOTIFY_CLIENT_ID, setup: mine && setupOpen(env), ...(await tabState(env)) }), { headers: { "cache-control": "no-store" } });
    }
    if (url.pathname === CALLBACK_PATH) {
      if (request.method !== "GET") return notFound();
      // Refusals here are pages with a way on to /setup, which names no key
      // (Codex, 2026-10-17: bare text was a dead end in the in-app browser).
      const toSetup = (status, why) => roomPage(renderRefusal({ why, back: "/setup", backLabel: "Set up" }),
        { status, headers: { "cache-control": "no-store" } });
      if (!(await reconnectOk())) {
        return toSetup(403, "Only the house's owner can reconnect Spotify: sign in on the house's setup page, then press Reconnect again.");
      }
      const done = await finishLogin(env, url.searchParams, url.origin);
      const key = env.PROGRAM_LIBRARY_KEY;
      // A state this house never gave out goes no further: on to the keyed
      // page would hand the key to whoever typed this address.
      if (!key || !done.known) {
        if (done.ok) return new Response(`Reconnected as ${done.name}.`, { status: 200, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
        return toSetup(400, done.why);
      }
      const said = done.ok ? { ok: true, name: done.name, endsAt: done.endsAt, first: !!done.first } : { why: done.why };
      // Started from the checklist: back to it, saying how it went.
      if (done.back === "setup") {
        return new Response(null, { status: 303, headers: { "cache-control": "no-store",
          location: `/setup?spotify=${encodeURIComponent(done.ok ? `Signed in to Spotify as ${done.name}.` : done.why)}` } });
      }
      return new Response(null, { status: 303, headers: {
        location: `/buttons/${key}/spotify?said=${encodeURIComponent(JSON.stringify(said))}`, "cache-control": "no-store" } });
    }

    // TALK (MC-15, 2026-09-12): the fifth tab and its three doors. The page
    // is GET; the doors are POSTs a page's own script makes — session (an
    // SDP offer in, an answer and a per-session capability out), tool (one
    // function call the backend asked for, relayed through callTool), closed
    // (the seconds the page counted, to the ledger). All 404 on a wrong key
    // or in a house without OPENAI_API_KEY. The checks, in the one order that
    // works (mcp/voice.js): origin → media type → capability shape →
    // capability live → allowlist and bounded parse → speaker → callTool.
    const talk = url.pathname.match(/^\/buttons\/([A-Za-z0-9_-]{8,128})\/talk(?:\/(session|tool|beat|closed))?$/);
    if (talk) {
      const key = env.PROGRAM_LIBRARY_KEY;
      if (!key || !sameSecret(talk[1], key) || !talkOn(env)) return notFound();
      const base = `/buttons/${key}`;
      const door = talk[2] ?? null;
      const say = (status, body, extra = {}) => new Response(JSON.stringify(body), {
        status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store",
          "x-content-type-options": "nosniff", "x-robots-tag": "noindex, nofollow", ...extra } });
      const budget = { remaining: 40 };
      const envB = withBudget(env, budget);
      const devices = parseRoomDevices(env);
      // The one speaker (MC-28), without a Spotify read: the bar corrects it
      // after its first answer if the music is somewhere the memo missed.
      const defaultDevice = (await pickCheap(env, request))?.name ?? fallbackDevice(env);

      if (!door) {
        if (request.method !== "GET") return roomRefuse(405, "The Talk page only answers GET.");
        let used = 0, usedSec = 0;
        try {
          const d = await station(envB, "voice-day", { day: houseDay(env), cap_minutes: talkMinutes(env) });
          used = d.used ?? 0; usedSec = d.used_sec ?? 0;
        } catch { used = 0; usedSec = 0; }
        return roomPage(renderTalk({
          base, devices, defaultDevice, used, usedSec, cap: talkMinutes(env), idleMs: IDLE_CLOSE_MS, beatMs: BEAT_MS,
          rateCents: VOICE_CENTS_PER_MINUTE, ...(await tabState(env)), hmark: await helperView(env),
          // Where a DJ's set asked by voice lands, when Talk files it (MC-36).
          asks: askDjOn(env) ? liveGuests(env) : null,
          // Maple crate's box, in a house with the skill (2026-11-08).
          crate: await alexaBox(envB),
          // Talk's presses and the WiiMs' readings (MC-39), in a house with WiiMs.
          presses: parseSpeakers(env).length > 0,
        }));
      }
      if (request.method !== "POST") return say(405, { error: "This door only answers POST." });
      const why = originCheck(request, url) ??
        contentTypeCheck(request, door === "session" ? "application/sdp" : "application/json");
      if (why) return say(403, { error: why });

      if (door === "session") {
        // The house's day first: a misconfigured zone is refused in words
        // before a cent is reserved.
        let day;
        try { day = houseDay(env); } catch (err) {
          console.log(`talk:session ${String(err?.message).slice(0, 200)}`);
          return say(500, { error: "HOUSE_TZ is not a timezone: set it to one (such as America/Los_Angeles) and deploy." });
        }
        const sdp = await readBounded(request, 64 * 1024);
        if (sdp === null) return say(413, { error: "The offer is too large." });
        if (!/^v=0\r?\n/.test(sdp)) return say(400, { error: "The body must be an SDP offer." });
        const cap = mintCap();
        let reserved;
        try {
          // A KEY THE SETUP PAGE GAVE lives in the settings store and is laid
          // on a request only: the Station's own env never has it, and its
          // alarm is what hangs a call up at the day's cap. So it rides with
          // the reserve, for the Station to keep (Codex, 2026-11-10). A
          // Worker secret is in the Station's env already and is not sent.
          reserved = await station(envB, "voice-reserve", { cap, day, cap_minutes: talkMinutes(env),
            ...((env.__keys ?? []).includes("OPENAI_API_KEY") ? { close_key: env.OPENAI_API_KEY } : {}) });
        } catch { return say(503, { error: "The ledger did not answer. Try again in a moment." }); }
        if (!reserved.ok) {
          if (reserved.code === "cap") {
            return say(429, { error: `The house has talked its ${reserved.cap_minutes} minutes today. Tomorrow is a new day.`,
              used: reserved.used, cap_minutes: reserved.cap_minutes });
          }
          if (reserved.code === "lines") {
            return say(429, { error: "Talk is open on two screens already. Hang up on one, or try again in a minute or two." });
          }
          return say(500, { error: `The ledger refused the session (${reserved.code}).` });
        }
        // Give the reservation back — only on an UNAMBIGUOUS refusal (Codex,
        // MC15BCD-9Q4): a 4xx with a body means nothing was opened. A lost
        // connection or a 5xx may have opened a session whose id never
        // reached us; that reservation stands (it is the charge anyway),
        // and the session, never bound to a peer, ends at OpenAI on its own.
        const release = async () => {
          try { await station(envB, "voice-void", { cap }); } catch { /* the sweep settles it */ }
        };
        // HANDS-FREE (the trial, voice.js handsFree): only where the house
        // has it on AND the page asked (the TV app's Talk screen does).
        let standby = handsFree(env) && request.headers.get("x-talk-standby") === "1";
        // HOW SOON IT ANSWERS A PAUSE (voice.js talkEagerness): the house's
        // own setting, on every line; nothing sent where the house says none.
        let eager = talkEagerness(env);
        const body = {
          session: {
            model: VOICE_MODEL, instructions: voicePrompt({ archive: talkArchive(env), asks: askDjOn(env) }),
            delegation: { type: "responses", responses: {
              model: backendModel(env), instructions: backendPrompt({ devices, defaultDevice,
                // A DJ's set filed for the curator (MC-36), where asks are on.
                asks: askDjOn(env),
                // Play now (MC-47 stage 4), where it is not off.
                playNow: playNowMode(env) !== "off",
                // Stage 5: a DJ with words and no length plays now.
                playNowOn: playNowMode(env) === "on",
                replay: env.PROGRAM_REPLAY_PLAYLIST || "replay",
                // The live guests (MC-18 stage 3): none while every guest is
                // dark, and then the prompt is exactly what it was.
                guests: liveGuests(env),
                // The endless DJ presets, for the steering rule (MC-23).
                endless: await talkEndless(env),
                // The archive preset, for its rule (2026-10-10).
                archive: talkArchive(env),
                // The WiiMs whose presets Talk may press (MC-39).
                wiims: parseSpeakers(env).map((b) => b.name) }),
              tools: [...voiceFunctions(env), { type: "web_search" }], tool_choice: "auto",
              // Independent lookups may run together (the docs, 2026-09-12).
              parallel_tool_calls: true } },
          },
          transport: { type: "webrtc", sdp },
        };
        let res, text, out = null;
        for (;;) {
          if (standby) { body.session.wake_policy = { type: "speech", vad_threshold: STANDBY_VAD }; body.session.idle_timeout_s = STANDBY_IDLE_S; }
          else { delete body.session.wake_policy; delete body.session.idle_timeout_s; }
          if (eager) body.session.speech_eagerness = eager; else delete body.session.speech_eagerness;
          try {
            res = await subrequest(envB, "https://api.openai.com/v1/live/sessions", {
              method: "POST",
              headers: { authorization: `Bearer ${env.OPENAI_API_KEY}`, "content-type": "application/json" },
              body: JSON.stringify(body),
            });
            text = await res.text();
          } catch { return say(502, { error: "OpenAI could not be reached. Try again in a moment." }); }
          try { out = JSON.parse(text); } catch { out = null; }
          // A refusal of the standby fields must not take Talk away: once
          // more without them, and the page is told it is hold-to-talk. A
          // 4xx with a body opened nothing, so nothing is charged twice.
          // The same for the eagerness, when it is the field OpenAI names:
          // the line opens at OpenAI's own pace, and a waiting line still waits.
          if (eager && res.status >= 400 && res.status < 500 && /speech_eagerness/i.test(`${out?.error?.message ?? ""} ${out?.error?.param ?? ""}`)) {
            console.log(`talk:session eagerness refused (${res.status}): ${String(out?.error?.message ?? "").slice(0, 200)}`);
            eager = null; continue;
          }
          if (standby && res.status >= 400 && res.status < 500) {
            console.log(`talk:session standby refused (${res.status}): ${String(out?.error?.message ?? "").slice(0, 200)}`);
            standby = false; continue;
          }
          break;
        }
        if (res.status >= 400 && res.status < 500) {
          await release();
          const msg = out?.error?.message ? String(out.error.message).slice(0, 300) : `status ${res.status}`;
          return say(502, { error: `OpenAI refused the session: ${msg}` });
        }
        if (!res.ok || typeof out?.transport?.sdp !== "string") {
          return say(502, { error: `OpenAI did not open the session (status ${res.status}). Try again in a moment.` });
        }
        // OpenAI's id onto the row, so the ledger's alarm can close the
        // session itself at the window's end. NO ID, OR NO BIND, NO SESSION
        // (Codex, MC15FIX-3T8): a session the ledger cannot govern is not
        // handed to the page. The answer is withheld, so the session never
        // gets its peer and ends at OpenAI on its own (their close reasons
        // include connection_lost — an inference from the documented
        // lifecycle, not a tested one); the ten stay charged.
        const sid = String(out.session?.id ?? "").trim().slice(0, 120);
        if (!sid) return say(502, { error: "OpenAI opened a session without an id; it was not used. Try again in a moment." });
        let bound = null;
        try { bound = await station(envB, "voice-bind", { cap, session_id: sid }); } catch { bound = null; }
        if (!bound?.ok) return say(503, { error: "The ledger could not take the session. Try again in a moment." });
        // For `wrangler tail` during the room test: what opened, never what was said.
        console.log(`talk:session opened cap=${cap.slice(0, 8)} used=${reserved.used}/${reserved.cap_minutes} backend=${backendModel(env)}${standby ? " standby" : ""}${eager ? ` eagerness=${eager}` : ""}`);
        return say(201, { id: sid, sdp: out.transport.sdp, cap, ...(standby ? { standby: true } : {}),
          used: reserved.used, used_sec: reserved.used_sec ?? null, cap_minutes: reserved.cap_minutes, remaining: reserved.remaining });
      }

      // The closed door also takes the capability in its body: a page on its
      // way out sends a beacon, and a beacon carries no headers (Codex,
      // MC16-8N2A). Read under the same ceiling either way.
      let raw = null;
      let cap = capFrom(request);
      if (!cap && door === "closed") {
        raw = await readBounded(request, 64 * 1024);
        if (raw === null) return say(413, { error: "The call is too large." });
        try { const b = JSON.parse(raw); cap = typeof b?.cap === "string" && CAP_RE.test(b.cap.toLowerCase()) ? b.cap.toLowerCase() : null; }
        catch { cap = null; }
      }
      if (!cap) return say(401, { error: "This call carries no session." });
      if (door === "tool") {
        // Live before the body is read: a dead capability buys no parse.
        let check;
        try { check = await station(envB, "voice-check", { cap }); }
        catch { return say(503, { error: "The ledger did not answer." }); }
        if (!check.live) return say(401, { error: "This session is over. Start a new one." });
      }
      if (raw === null) raw = await readBounded(request, 64 * 1024);
      if (raw === null) return say(413, { error: "The call is too large." });
      let body;
      try { body = JSON.parse(raw); }
      catch { return say(400, { error: "The call must be JSON." }); }

      if (door === "beat") {
        // "Still here": the charge runs on, and the page learns the day's count.
        let beat;
        try { beat = await station(envB, "voice-beat", { cap, cap_minutes: talkMinutes(env) }); }
        catch { return say(503, { error: "The ledger did not answer." }); }
        if (!beat.ok) {
          const over = beat.code === "over" || beat.code === "cap";
          return say(over ? 401 : 404, { error: beat.code === "cap" ? "The house has used its minutes for today." : "This session is over.",
            ...(beat.used != null ? { used: beat.used, cap_minutes: beat.cap_minutes, remaining: beat.remaining } : {}) });
        }
        return say(200, { ok: true, used: beat.used, used_sec: beat.used_sec ?? null, cap_minutes: beat.cap_minutes, remaining: beat.remaining });
      }
      if (door === "closed") {
        // "Done": the ledger hangs up at OpenAI itself and stops the clock;
        // whatever the page counted is not asked for (MC-16).
        let settled;
        try { settled = await station(envB, "voice-settle", { cap }); }
        catch { return say(503, { error: "The ledger did not answer." }); }
        if (!settled.ok) return say(404, { error: "No such session." });
        let day = null;
        try { day = await station(envB, "voice-day", { day: houseDay(env), cap_minutes: talkMinutes(env) }); } catch { day = null; }
        console.log(`talk:closed cap=${cap.slice(0, 8)} seconds=${settled.seconds ?? "?"} by=${settled.closed_by}${settled.note ? ` (${settled.note})` : ""}`);
        // THE TRIAL'S MEASUREMENTS (hands-free, 2026-12-02): the TV app's
        // console does not reach the TV's log, so the page hands its timing
        // lines over with "done" (what happened when, never what was said),
        // and the house keeps the last eight calls' under one key.
        if (handsFree(env) && Array.isArray(body?.hf) && body.hf.length) {
          try {
            const lines = body.hf.slice(0, 80).map((l) => String(l).slice(0, 160));
            let kept = []; try { kept = JSON.parse((await env.PROGRAMS.get("trial:talkhf")) ?? "[]"); } catch { kept = []; }
            if (!Array.isArray(kept)) kept = [];
            kept = kept.filter((c) => c?.cap !== cap.slice(0, 8));
            kept.push({ cap: cap.slice(0, 8), at: new Date().toISOString(), seconds: settled.seconds ?? null, lines });
            await env.PROGRAMS.put("trial:talkhf", JSON.stringify(kept.slice(-8)));
          } catch { /* a measurement lost is not a call lost */ }
        }
        return say(200, { ok: true, minutes: settled.minutes, seconds: settled.seconds, closed_by: settled.closed_by,
          used: day?.used ?? null, used_sec: day?.used_sec ?? null, cap_minutes: talkMinutes(env), remaining: day?.remaining ?? null });
      }

      // door === "tool"
      let parsed;
      try { parsed = parseToolCall(body, VOICE_TOOLS); }
      catch (err) { return say(400, { error: talkErrorWords(err) }); }
      const refusal = speakerRule(parsed.name, parsed.args, devices);
      if (refusal) {
        console.log(`talk:tool cap=${cap.slice(0, 8)} ${parsed.name} refused: ${refusal}`);
        return say(422, { error: refusal });
      }
      const canon = canonicalDevice(parsed.args, devices);
      // A listener request's id never comes in on the archive (2026-10-10):
      // the voice settles no request.
      const voiceArgs = { ...(parsed.args ?? {}) };
      if (parsed.name === "play_archive") delete voiceArgs.request_id;
      const argsIn = canon ? { ...voiceArgs, device: canon } : voiceArgs;
      // TALK TAKES THE ORDER (MC-36): a DJ's set filed for the curator, as the
      // Ask form files it, so a hang-up loses nothing. Nothing starts yet (the
      // house starts it when it lands), so no speaker is stamped.
      if (parsed.name === "ask_dj") {
        try {
          const out = await askByVoice({ ...envB, __via: "talk" }, ctx, argsIn);
          console.log(`talk:tool cap=${cap.slice(0, 8)} ask_dj ${out.status} (${logArgs(argsIn)})`);
          return say(200, { output: JSON.stringify(out) });
        } catch (err) {
          console.log(`talk:tool cap=${cap.slice(0, 8)} ask_dj error: ${String(err?.message ?? err).slice(0, 200)}`);
          return say(200, { error: talkErrorWords(err) });
        }
      }
      // TALK PRESSES THE BUTTONS (MC-39, talk-press.js): a WiiM's preset by
      // number or by what it holds, and a house DJ put on by name pressed on
      // their own key, as maple crate presses them. The page follows the
      // speaker only after a press the helper confirmed (or a Spotify start).
      // A DJ who can't be pressed goes on to play_endless, as before.
      // Deploy 2: the move (move_music), and a pause or a resume of a WiiM the
      // helper hears on Tidal or the radio; anything else goes on to Spotify.
      const TALK_OWN = { press_preset: (e) => talkPressPreset(e, argsIn), play_endless: (e) => talkOwnKey(e, argsIn, canon),
        move_music: (e) => talkMove(e, canon), playback_control: (e) => talkTransport(e, argsIn, canon) };
      if (Object.hasOwn(TALK_OWN, parsed.name)) {
        try {
          const r = await TALK_OWN[parsed.name]({ ...envB, __via: "talk" });
          if (r) {
            console.log(`talk:tool cap=${cap.slice(0, 8)} ${parsed.name} did ${JSON.stringify(r.out.did ?? { keys: r.out.keys?.length ?? 0 }).slice(0, 160)}`);
            return say(200, { output: JSON.stringify(r.out), ...(r.stamp ? { started: r.stamp } : {}) }, r.stamp ? { "set-cookie": pickCookie(r.stamp) } : {});
          }
        } catch (err) {
          console.log(`talk:tool cap=${cap.slice(0, 8)} ${parsed.name} error: ${String(err?.message ?? err).slice(0, 200)}`);
          return say(200, { error: talkErrorWords(err) });
        }
      }
      let call;
      try { call = voiceWriterCall(parsed.name, argsIn); }
      catch (err) { return say(200, { error: talkErrorWords(err) }); }
      try {
        // Marked as Talk on its own copy of env (MC-18), as the voice role is
        // at /mcp: a guest's record says "talk" whatever the arguments claim.
        // HANDS-FREE IN THE TV'S OWN ROOM (2026-12-03): the page says which
        // room it is in (x-talk-here, only from the TV app's hands-free
        // screen, and only a speaker of the house counts). A skip, one song
        // back, a pause or a play-again there is answered as soon as Spotify
        // takes it, with no 0.8 s wait and no read of the new song: the line
        // hangs up on this answer and the desk says nothing after it. A skip
        // named for another room keeps the read, and the desk names the song
        // as before (tools.js playback_control, __quickHere).
        let hereRoom = "";
        try { hereRoom = decodeURIComponent(String(request.headers.get("x-talk-here") ?? "")).trim().slice(0, 60); } catch { hereRoom = ""; }
        const here = hereRoom ? canonicalDevice({ device: hereRoom }, devices) : null;
        const quick = !!here && call.name === "playback_control" && ["next", "previous", "pause", "resume"].includes(call.args?.action)
          && (canon ? canon === here : !String(call.args?.device ?? "").trim());
        let out = await callTool({ ...env, __via: "talk", ...(quick ? { __quickHere: here } : {}) }, call.name, call.args, budget);
        console.log(`talk:tool cap=${cap.slice(0, 8)} ${call.name} ok (${logArgs(call.args)})`);
        // What Spotify can't see (MC-39 deploy 2): each WiiM as the helper
        // hears it, its EQ and its Tidal or radio, beside Spotify's answer.
        if (call.name === "now_playing" && out && typeof out === "object" && !Array.isArray(out)) {
          const wiims = await talkWiims(envB).catch(() => []);
          if (wiims.length) out = { ...out, wiims };
        }
        // A START BY VOICE IS A CHOICE (the owner, 2026-10-10: Deep Dive's page
        // opened on the Ultra, chosen earlier, while Talk had started him on
        // the Master Bedroom). A speaker Talk starts music on is stamped as a
        // tap or a Play is, so every page follows it for the half hour.
        // And the page is told where music started or was turned at once
        // (`started`): the TV's Talk hangs up after its answer when that is
        // the TV's own room (talkScript).
        const stamped = canon && talkStarted(call.name, call.args, out);
        const startedOn = stamped ? canon : call.name === "steer_endless" && out?.started_on ? String(out.started_on).slice(0, 60) : null;
        // AND WHERE IT ONLY ACTED (the owner, 2026-12-02, from the couch: "when
        // we say skip the song and the desk says it skips ... and then still
        // there is silence ... should it maybe just immediately go to the
        // music"): a skip, a pause, the volume. No choice of speaker, so no
        // stamp; the TV's Talk goes back to the music after its answer.
        // No speaker named (the couch, the same night: "skip this song" names
        // none, so the line waited out its quiet seconds): the speaker
        // Spotify says it acted on, when it is one of the house's.
        const actedOn = !startedOn && call.name === "playback_control"
          ? canon ?? canonicalDevice({ device: out?.device }, devices) : null;
        return say(200, { output: JSON.stringify(out), ...(startedOn ? { started: startedOn } : {}), ...(actedOn ? { acted: actedOn } : {}) }, stamped
          ? { "set-cookie": pickCookie(canon) } : {});
      } catch (err) {
        // The tool's own refusal is an answer the desk can say aloud.
        console.log(`talk:tool cap=${cap.slice(0, 8)} ${call.name} error: ${String(err?.message ?? err).slice(0, 200)}`);
        return say(200, { error: talkErrorWords(err) });
      }
    }
    // THE TV PAGE'S OTHER SCREENS (MC-46, tv.js and tvpages.js), all GET and
    // all from what the house keeps: no Spotify call but Favorites' own.
    //   …/tv/song   once a song: what comes next and the DJ's words, as JSON
    //   …/tv/shelf  the Shelf's programs as covers; a press is the Shelf's own
    //               Play (/notes/<key>/play, `back=tv`)
    //   …/tv/favorites  the hearted songs as covers; a press plays
    //               (/notes/<key>/favorites/play, `back=tv`)
    //   …/tv/tune/<dj>  a DJ's dials as sliders; Apply is the Tune route's own
    //               POST (/<dj>/tune, `back=tv`)
    //   …/tv/notes/<slug>  a program's whole notes, for reading (tvpages.js)
    //   …/tv/read?a=<artist>[&id=<piece>]  Read more: the Guardian's pieces
    //               about an artist, and one of them to read (readmore.js)
    //   …/tv/say?q=<words>  what was said to TV Bro's voice search, done as
    //               maple crate does it, then back to the TV page (tvsay.js)
    //   …/tv/djs     every DJ, in three groups (tvdj.js, tvpages.js)
    //   …/tv/dj/<dj> one DJ's screen; a POST is a press on it
    //   …/tv/face/<dj>.jpg  a DJ's sleeve (art/covers, the COVERS binding)
    const tvMore = url.pathname.match(/^\/buttons\/([A-Za-z0-9_-]{8,128})\/tv\/(song|shelf|favorites|say|djs|talk|about|read|reading|tune\/([a-z0-9-]{1,40})|notes\/([a-z0-9-]{1,64})|dj\/([a-z0-9-]{1,40})|face\/([a-z0-9-]{1,40})\.jpg)$/);
    if (tvMore) {
      const key = env.PROGRAM_LIBRARY_KEY;
      if (!key || !sameSecret(tvMore[1], key)) return notFound();
      if (request.method !== "GET" && !((tvMore[5] || tvMore[2] === "say") && request.method === "POST")) return roomRefuse(405, "This page only answers GET.");
      const base = `/buttons/${key}`;
      const q = url.searchParams;
      // A DJ'S SLEEVE: the cover their playlist wears, the same file a swap
      // uploads (room.js faceBase64). A DJ of this house only.
      if (tvMore[6]) {
        const dj = findDj(env, tvMore[6]);
        let res = null;
        if (dj && !dj.archiveOnly && typeof env.COVERS?.fetch === "function") {
          try { res = await env.COVERS.fetch(new Request(`https://covers.invalid/${dj.key}.jpg`, { method: "GET" })); } catch { res = null; }
        }
        if (!res?.ok) return new Response("No sleeve.", { status: 404, headers: { "cache-control": "no-store" } });
        return new Response(res.body, { headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=86400",
          "x-content-type-options": "nosniff" } });
      }
      if (tvMore[2] === "song" && q.get("more") === "1") {
        // MORE FROM WIKIPEDIA, asked by the button (musicbrainz.js wikiMore).
        let more = null;
        try { more = await wikiMore(env, String(q.get("w") ?? "").slice(0, 160), String(q.get("s") ?? "").slice(0, 120)); } catch { more = null; }
        return new Response(JSON.stringify({ more }), { headers: { "content-type": "application/json; charset=utf-8",
          "cache-control": "no-store", "x-content-type-options": "nosniff" } });
      }
      if (tvMore[2] === "song") {
        const slug = String(q.get("slug") ?? ""), btn = Number(q.get("btn"));
        let rec = null, session = null, dj = null;
        if (/^[a-z0-9-]{1,64}$/.test(slug)) {
          try { rec = await programsKV(env).get(`program:${slug}`, { type: "json" }); } catch { rec = null; }
          dj = rec ? programDj(env, rec.dj)?.name ?? null : null;
        } else if (Number.isInteger(btn) && btn >= 1 && btn <= 12 && parseEndless(env)?.mode === "live" && env.STATION) {
          try { session = (await endlessLoad(env))?.sessions?.[String(btn)] ?? null; } catch { session = null; }
        }
        // And the song facts (MusicBrainz, Wikipedia) by the song's code,
        // for any Spotify song: kept by code, so a song is looked up once.
        const isrc = String(q.get("isrc") ?? "");
        let facts = null;
        // And Genius (genius.js, 2026-11-16): producers, samples, covers, and
        // its About text, asked beside the facts, by title and artist.
        let genius = null, extra = null, read = null, find = null;
        if ((isrc || (q.get("t") && q.get("a"))) && songLookupAllowed()) {
          const t = String(q.get("t") ?? ""), a = String(q.get("a") ?? "");
          // READ MORE (readmore.js): how many pieces the Guardian has about
          // the artist, asked beside the facts and kept by artist, so the
          // button shows with its count and its list opens at once.
          let info;
          [info, read] = await Promise.all([
            songInfo(env, { isrc, ms: Number(q.get("ms")) || 0, title: t, artist: a, album: String(q.get("al") ?? "") }),
            a && guardianOn(env) ? readMore(env, a).catch(() => null) : null,
          ]);
          ({ facts, genius, extra } = info);
          // Removed pieces are not counted (readindex.js).
          const hidden = (read || t) ? await hiddenSet(env) : new Set();
          if (read) { const items = unhidden(read.items, "guardian", hidden); read = items.length ? { name: read.name, n: items.length } : null; }
          // FIND MORE (readfind.js): where the song stands with the curator's
          // web search: pieces kept, a search waiting, or free to ask.
          if (t && a) {
            try {
              const fs = findShown(await findState(env, { title: t, artist: a, album: String(q.get("al") ?? "").slice(0, 200) }), hidden);
              find = fs ? { state: fs.state, n: (fs.items?.length ?? 0) + (fs.also?.length ?? 0), slug: fs.slug, ...(fs.more ? { more: fs.more } : {}) } : null;
            } catch { find = null; }
          }
        }
        return new Response(JSON.stringify({ ...tvSong({ uri: q.get("uri"), title: String(q.get("t") ?? "").slice(0, 300), rec, session, dj }), facts, genius, extra, read, find }), {
          headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store",
            "x-content-type-options": "nosniff", "x-robots-tag": "noindex, nofollow" } });
      }
      // The room these screens act for: the one the TV page showed, else the
      // house's one speaker, as every page reads it.
      const roomNames = parseRoomDevices(env);
      const roomName = roomNames.find((n) => speakerSlug(n) === String(q.get("room") ?? "")) ??
        roomNames.find((n) => n === speakerFor(request, env)) ?? roomNames.find((n) => n === fallbackDevice(env)) ?? roomNames[0] ?? null;
      const room = roomName ? { name: roomName, slug: speakerSlug(roomName) } : null;
      // An answer for the TV page, through a short-lived note (never in its address).
      const toTv = async (heard, said, onRoom = room) => {
        const id = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
        try { await programsKV(env).put(`tvsaid:${id}`, JSON.stringify({ heard, said }), { expirationTtl: 900 }); } catch { /* the page then says nothing */ }
        return new Response(null, { status: 303, headers: {
          location: `${base}/tv?${onRoom ? `room=${encodeURIComponent(onRoom.slug)}&` : ""}vs=${id}`, "cache-control": "no-store" } });
      };
      // THE DJS (tvdj.js): the list, and one DJ's screen; a press on it is a
      // POST here, done as the Echo door or the voice ask does it, and its
      // answer shows on the TV page. The DJ's screen names the DJ for what is
      // said to TV Bro's voice search while it is open (a cookie the other
      // screens clear).
      // ALL THE READING (readindex.js): the Shelf's other list, on the TV.
      if (tvMore[2] === "reading") {
        const r = await readingPage(env, q);
        if (r.artist) return roomPage(renderTvReadingArtist({ base, room, dj: r.dj, artist: r.artist, djName: r.djName }));
        if (r.missing) return new Response(null, { status: 303, headers: { "cache-control": "no-store",
          location: `${base}/tv/reading?${[room ? `room=${room.slug}` : "", r.dj ? `dj=${encodeURIComponent(r.dj)}` : ""].filter(Boolean).join("&")}`.replace(/\?$/, "") } });
        return roomPage(renderTvReading({ base, room, dj: r.dj, view: r.view, n: r.n, unreadable: r.unreadable, djName: r.djName }));
      }
      // READ MORE: the list for an artist, or one piece of it. A piece is
      // only read from an artist's own list, so the page cannot be made to
      // fetch any Guardian address at all.
      if (tvMore[2] === "read") {
        const artist = String(q.get("a") ?? "").replace(/\s+/g, " ").trim().slice(0, 200);
        const name = readName(artist);
        // The song the list was opened from rides along, so the web's pieces
        // (readfind.js) are the ones for the song that was playing then.
        const song = { title: String(q.get("t") ?? "").slice(0, 300), artist, album: String(q.get("al") ?? "").slice(0, 200) };
        const songQ = `a=${encodeURIComponent(artist)}${song.title ? `&t=${encodeURIComponent(song.title)}` : ""}${song.album ? `&al=${encodeURIComponent(song.album)}` : ""}`;
        // Opened from the Shelf's Reading (`from=reading`): back is that list.
        const listAt = q.get("from") === "reading" ? `${base}/tv/reading${room ? `?room=${room.slug}` : ""}` : `${base}/tv/read?${room ? `room=${room.slug}&` : ""}${songQ}`;
        const gone = () => new Response(null, { status: 303, headers: { location: `${base}/tv?${room ? `room=${room.slug}&` : ""}v=dis`, "cache-control": "no-store" } });
        const toList = () => new Response(null, { status: 303, headers: { location: listAt, "cache-control": "no-store" } });
        // A PIECE ON ANOTHER SITE: its code for a phone's camera. Only a kept
        // piece, by its place in the song's own list.
        // FROM THE SHELF'S READING, BY DJ: a piece by its name (readindex.js),
        // and back to its artist there.
        if (q.get("from") === "reading" && pieceKeyOk(q.get("k"))) {
          const rd = /^(none|[a-z0-9-]{1,60})$/.exec(q.get("rd") ?? "")?.[0] ?? "";
          const ra = /^[a-z0-9]{1,80}$/.exec(q.get("ra") ?? "")?.[0] ?? "";
          const backTo = `${base}/tv/reading?${[room ? `room=${room.slug}` : "", rd ? `dj=${encodeURIComponent(rd)}` : "", ra ? `a=${ra}` : ""].filter(Boolean).join("&")}`.replace(/\?$/, "");
          const away = () => new Response(null, { status: 303, headers: { location: backTo, "cache-control": "no-store" } });
          let found = null;
          try { found = await readingPiece(env, q.get("k")); } catch { found = null; }
          if (!found) return away();
          if (found.source === "web") {
            const it = found.item;
            return roomPage(renderTvCode({ back: backTo, item: it, line: findLine(it), svg: qrSvg(it.url, { label: `A code that opens ${it.source}` }) }));
          }
          let piece = null;
          try { piece = guardianOn(env) ? await guardianPiece(env, found.item.id) : null; } catch { piece = null; }
          if (!piece) return away();
          return roomPage(renderTvPiece({ back: backTo, piece: { ...piece, kind: found.item.kind ?? "" } }));
        }
        const xs = findSlugOk(q.get("s"));
        if (xs && /^(\d|1[0-4])$/.test(q.get("x") ?? "")) {
          const it = await findItem(env, xs, Number(q.get("x")));
          if (!it) return toList();
          return roomPage(renderTvCode({ back: listAt, item: it, line: findLine(it), svg: qrSvg(it.url, { label: `A code that opens ${it.source}` }) }));
        }
        let list = null, find = null;
        try { list = name && guardianOn(env) ? await readMore(env, name) : null; } catch { list = null; }
        try { find = song.title ? await findState(env, song) : null; } catch { find = null; }
        // Pieces the owner removed are not shown; a web piece keeps its place (`ix`) for its code page.
        const hidden = (list || find?.items || find?.also) ? await hiddenSet(env) : new Set();
        if (list) { const items = unhidden(list.items, "guardian", hidden); list = items.length || find ? { ...list, items } : null; }
        find = findShown(find, hidden);
        if (!list && !find) return gone();
        const id = guardianId(q.get("id"));
        if (!id) {
          const fc = /^(asked|more|already|found|all|full|cap|no-curator|no-song|failed)$/.exec(q.get("fc") ?? "")?.[0] ?? null;
          return roomPage(renderTvRead({ base, room, name: list?.name ?? name, items: list?.items ?? [], song, songQ,
            find: findLined(find), said: fc ? FIND_SAY[fc] : "" }));
        }
        let piece = null;
        try { piece = list?.items.some((it) => it.id === id) ? await guardianPiece(env, id) : null; } catch { piece = null; }
        if (!piece) return toList();
        return roomPage(renderTvPiece({ back: listAt, piece: { ...piece, kind: list.items.find((it) => it.id === id)?.kind ?? "" } }));
      }
      // ABOUT FMWAX (the owner, 2026-11-19): the house's version and what is
      // connected, from its own records (no Spotify call), and the remote's keys.
      if (tvMore[2] === "about") {
        const now = Date.now();
        const tz = env.HOUSE_TZ || "America/Los_Angeles";
        const clock = (ms) => { try { return new Date(ms).toLocaleTimeString("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" }); } catch { return ""; } };
        const cfg = parseEndless(env);
        const [version, hv, crate, until, state, talkDay] = await Promise.all([
          versionLine(env, now).catch(() => null), helperView(env, now).catch(() => ({})), alexaBox(env, now).catch(() => null),
          throttledUntil(env).catch(() => null), cfg?.mode === "live" ? endlessLoad(env).catch(() => null) : null,
          talkOn(env) ? station(env, "voice-day", { day: houseDay(env), cap_minutes: talkMinutes(env) }).catch(() => null) : null]);
        const rows = [];
        rows.push(hv?.helper === "on" ? { label: "Home helper", state: "On", tone: "on", more: hv.lan?.hands ? "hears and presses the WiiMs" : "hears the WiiMs" }
          : hv?.helper === "off" ? { label: "Home helper", state: "Off", tone: "off", more: hv.helperHeard ? `last heard ${hv.helperHeard.replace(/^at /, "at ")}` : "" }
          : { label: "Home helper", state: "Not set up" });
        rows.push(until ? { label: "Spotify", state: "Resting", tone: "off", more: `too many calls; back in about ${Math.max(1, Math.ceil((until - now) / 60000))} min` }
          : { label: "Spotify", state: "Fine", tone: "on" });
        if (catalogAvailable(env, "tidal")) rows.push({ label: "Tidal", state: "On", tone: "on", more: "starts on a WiiM through the helper" });
        if (crate) {
          const last = crate.heard?.[0];
          rows.push({ label: crate.invocation ? crate.invocation.charAt(0).toUpperCase() + crate.invocation.slice(1) : "Alexa skill",
            state: crate.acts ? "On" : "Dry run", tone: crate.acts ? "on" : "off", more: last?.at ? `last heard ${clock(last.at)}` : "nothing heard yet" });
        } else rows.push({ label: "Alexa skill", state: "Not set up" });
        rows.push(talkOn(env) ? { label: "Talk", state: `${talkDay?.used ?? 0} of ${talkMinutes(env)} min`, more: "used today" } : { label: "Talk", state: "Not set up" });
        if (cfg?.mode === "live") {
          const runs = state && state.day === houseDay(env) ? Number(state.runs) || 0 : 0;
          rows.push({ label: "DJ runs", state: `${Math.max(0, cfg.dailyRuns - runs)} of ${cfg.dailyRuns}`, more: "left today" });
        }
        const res = roomPage(renderTvAbout({ base, room, version, rows, talk: talkOn(env) && inTvApp(request.headers.get("user-agent")) }));
        res.headers.append("set-cookie", tvDjClear);
        return res;
      }
      // TALK ON THE TV (MC-48): the phone's Talk, made for a TV; the TV
      // page's room, the day's minutes. A house without Talk has none, and
      // a TV's browser is sent back too (inTvApp: it gives a page no
      // microphone, and the screen would open a line it can't use).
      if (tvMore[2] === "talk") {
        if (!talkOn(env) || !inTvApp(request.headers.get("user-agent"))) return new Response(null, { status: 303, headers: { location: `${base}/tv${room ? `?room=${room.slug}` : ""}`, "cache-control": "no-store" } });
        let used = 0, usedSec = 0;
        try {
          const d = await station(env, "voice-day", { day: houseDay(env), cap_minutes: talkMinutes(env) });
          used = d.used ?? 0; usedSec = d.used_sec ?? 0;
        } catch { used = 0; usedSec = 0; }
        const res = roomPage(renderTvTalk({ base, room, devices: roomNames, used, usedSec, cap: talkMinutes(env),
          idleMs: IDLE_CLOSE_MS, beatMs: BEAT_MS, rateCents: VOICE_CENTS_PER_MINUTE,
          handsFree: handsFree(env), standbyCents: STANDBY_CENTS_PER_MINUTE, quietMs: HANDSFREE_QUIET_MS, micGain: TV_MIC_GAIN }));
        res.headers.append("set-cookie", tvDjClear);
        return res;
      }
      if (tvMore[2] === "djs") {
        const res = roomPage(renderTvDjs({ base, room, groups: await tvDjList(env) }));
        res.headers.append("set-cookie", tvDjClear);
        return res;
      }
      if (tvMore[5]) {
        const dkey = house(env).djs[tvMore[5]]?.key ?? tvMore[5];
        if (request.method === "POST") {
          const origin = request.headers.get("origin");
          if (origin && origin !== "null" && origin !== url.origin) return roomRefuse(403, `This was sent from ${origin}, not from ${url.origin}.`);
          let form = null;
          try { form = await request.formData(); } catch { form = null; }
          const act = String(form?.get("do") ?? "");
          if (!["play", "fresh", "more", "change", "words", "surprise"].includes(act)) return roomRefuse(400, "That is not a press this screen has.");
          const rn = roomNames.find((n) => speakerSlug(n) === String(form?.get("room") ?? "")) ?? room?.name ?? null;
          const onRoom = rn ? { name: rn, slug: speakerSlug(rn) } : null;
          const out = await tvDjAct(env, ctx, { key: dkey, act, words: String(form?.get("words") ?? ""), set: tvDjSettings(request, dkey, env),
            room: onRoom?.name ?? null, rooms: roomNames });
          return toTv(out.heard, tvLine(out.said), onRoom);
        }
        const d = await tvDjFacts(env, dkey);
        if (!d) return new Response(null, { status: 303, headers: { location: `${base}/tv/djs${room ? `?room=${room.slug}` : ""}`, "cache-control": "no-store" } });
        const tune = d.kind !== "writer" && env.HOUSE && dialsOf(d.key).length ? `${base}/tv/tune/${d.key}${room ? `?room=${room.slug}` : ""}` : null;
        const res = roomPage(renderTvDj({ base, room, d, set: tvDjSettings(request, d.key, env), action: `${base}/tv/dj/${d.key}`, tune }));
        res.headers.append("set-cookie", tvDjCookie(d.key));
        return res;
      }
      // SAY IT (tvsay.js): TV Bro's search engine is this address, so what is
      // said to its voice search arrives here as `q`. Read against maple
      // crate's own sentences and done by its door, in the TV's room unless
      // another is said; the same words twice within a minute are done once
      // (a reload, a second press). What was heard and done goes to the TV
      // page by a short-lived note, never in its address.
      // THE FMWAX TV APP POSTS THEM (v1.7, the review of 2026-11-19): the words
      // as a form's `q`, so they are in no address; TV Bro can only make an
      // address, so a GET is still done. An app on an older house gets this
      // door's 405 and asks the old way.
      if (tvMore[2] === "say") {
        let asked = q.get("q");
        if (request.method === "POST") {
          const origin = request.headers.get("origin");
          if (origin && origin !== "null" && origin !== url.origin) return roomRefuse(403, `This was sent from ${origin}, not from ${url.origin}.`);
          let form = null;
          try { form = await request.formData(); } catch { form = null; }
          asked = form?.get("q");
        }
        const words = String(asked ?? "").replace(/\s+/g, " ").trim().slice(0, 300);
        const kv = programsKV(env);
        let said;
        const x = words ? tvIntent(words, roomNames, { playNow: playNowMode(env) !== "off" }) : null;
        // A DJ'S SCREEN IS OPEN: words that name no DJ and are no command
        // ("acoustic piano blues", "the Cramps in 1979") are for that DJ,
        // with their settings on this TV.
        const ctxRaw = cookieOf(request, TV_DJ_COOKIE);
        const ctxKey = ctxRaw && house(env).djs[ctxRaw] ? house(env).djs[ctxRaw].key ?? ctxRaw : null;
        // Once a minute, as an act below is: a page loaded twice files one set.
        if (words && ctxKey && (!x || x.body.request.intent.name === "AskIntent" || x.body.request.intent.name === "PlayNowIntent")) {
          const once = `tvsay:dj:${ctxKey}:${words.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 120)}:${room?.slug ?? ""}`;
          let before = null;
          try { before = await kv.get(once); if (!before) await kv.put(once, "\u2026", { expirationTtl: 60 }); } catch { before = null; }
          if (before) return toTv(words, before === "\u2026" ? "Already on it." : `Said a moment ago, not done twice: ${before}`);
          const out = await tvDjAct(env, ctx, { key: ctxKey, act: "words", words, set: tvDjSettings(request, ctxKey, env),
            room: room?.name ?? null, rooms: roomNames });
          const line = tvLine(out.said);
          try { await kv.put(once, line.slice(0, 400), { expirationTtl: 60 }); } catch { /* the placeholder lapses */ }
          return toTv(words, line);
        }
        if (!x) said = TV_NOT_CAUGHT;
        else {
          // ONCE, FOR WHAT CHANGES SOMETHING (the owner's first try, 2026-11-15:
          // "what's playing" asked twice got "done a moment ago" the second
          // time): a question is answered every time; an act said again
          // within a minute is not done twice, and its first answer is shown.
          const asks = x.body.request.intent.name === "NowIntent";
          const once = `tvsay:${x.said.replace(/[^a-z0-9]+/g, "-").slice(0, 120)}:${room?.slug ?? ""}`;
          let before = null;
          if (!asks) {
            try { before = await kv.get(once); if (!before) await kv.put(once, "\u2026", { expirationTtl: 60 }); } catch { before = null; }
          }
          if (before) said = before === "\u2026" ? "Already on it." : `Said a moment ago, not done twice: ${before}`;
          else {
            const envTv = room ? { ...env, DEFAULT_DEVICE: room.name } : env;
            let read = alexaHeard(x.body, envTv, Date.now());
            // Play now's search (MC-47 stage 4), as maple crate's door does it.
            if (read.kind === "play-now") read = await alexaPlayNow(x.body, envTv, read);
            let acted = null;
            // A try that broke is not kept as done (the review, 2026-11-19:
            // the same words within the minute were answered "Already done",
            // with the failure after it): saying it again tries it again.
            let broke = false;
            try { acted = await alexaAct(envTv, ctx, read); } catch {
              acted = { say: "Something went wrong on the house's side; nothing more was done." };
              broke = true;
              if (!asks) { try { await kv.delete(once); } catch { /* it lapses in a minute */ } }
            }
            said = tvLine(acted?.say ?? read.say ?? TV_NOT_CAUGHT);
            if (!asks && !broke) { try { await kv.put(once, said.slice(0, 400), { expirationTtl: 60 }); } catch { /* the placeholder lapses */ } }
          }
        }
        const id = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
        try { await kv.put(`tvsaid:${id}`, JSON.stringify({ heard: words, said }), { expirationTtl: 900 }); } catch { /* the page then says nothing */ }
        return new Response(null, { status: 303, headers: {
          location: `${base}/tv?${room ? `room=${encodeURIComponent(room.slug)}&` : ""}vs=${id}`, "cache-control": "no-store" } });
      }
      if (tvMore[4]) {
        // From the Shelf (`from=shelf`, the owner, 2026-11-16: a press opens
        // the program, and Play is on its page) or from the song page.
        const fromShelf = q.get("from") === "shelf";
        let rec = null, meta = null;
        try { ({ value: rec, metadata: meta } = await programsKV(env).getWithMetadata(`program:${tvMore[4]}`, { type: "json" })); } catch { rec = null; }
        if (!rec) {
          return new Response(null, { status: 303, headers: { location: fromShelf ? `${base}/tv/shelf${room ? `?room=${room.slug}` : ""}`
            : `${base}/tv${room ? `?room=${room.slug}&v=dis` : "?v=dis"}`, "cache-control": "no-store" } });
        }
        const uri = String(q.get("uri") ?? "");
        const cat = programCatalog(rec);
        const SONG_URI = /^(spotify|tidal):track:[A-Za-z0-9]{1,30}$/;
        const su = programSpotifyUris(rec);
        // A TIDAL PROGRAM TOO (the owner, 2026-11-16): put on the Tidal requests
        // preset and its key pressed by the home helper, as the phone's Shelf
        // does, on a WiiM only.
        const tidalHands = cat === "tidal" && room && parseSpeakers(env).some((b) => b.name === room.name) && guestFor(env, "tidal")?.live
          ? !!(await helperView(env)).lan?.hands : false;
        const canPlay = fromShelf && !!room && (tidalHands || (catalogAvailable(env, "spotify") && (!cat || cat === "spotify") && su.uris.length > 0 && !su.notSpotify.length));
        const sp = /^(ok|jumbled|sent|asleep|failed|throttled|gone|no|helper|tidal-busy)$/.exec(q.get("sp") ?? "")?.[0] ?? null;
        const said = !sp ? "" : sp === "ok" ? `Playing on the ${room?.name ?? "speaker"}.` : tvFlashWords({ shelf: { code: sp, on: room?.name ?? "" } });
        return roomPage(renderTvNotes({ base, room, rec, uri: SONG_URI.test(uri) ? uri : "",
          dj: programDj(env, rec.dj)?.name ?? (rec.dj ? String(rec.dj) : null), from: fromShelf ? "shelf" : "dis", said,
          play: canPlay ? { action: `/notes/${key}/play`, slug: tvMore[4] } : null, meta,
          noPlay: fromShelf && !canPlay ? (cat === "tidal" ? "A Tidal program plays on a WiiM, with the home helper on." : cat === "files" ? "An archive set starts from the archive preset." : null) : null }));
      }
      // FAVORITES (favorites.js, 2026-12-16): the list read from Spotify as
      // the phone's page reads it; a press is that page's own Play.
      if (tvMore[2] === "favorites") {
        if (!favsHere(env)) return new Response(null, { status: 303, headers: { location: `${base}/tv/shelf${room ? `?room=${room.slug}` : ""}`, "cache-control": "no-store" } });
        const list = await favList(env);
        return roomPage(renderTvFavorites({ base, room, play: `/notes/${key}/favorites/play`, all: q.get("all") === "1",
          list: { ...list, songs: list.songs.map((s) => ({ ...s, who: findDj(env, s.dj)?.name ?? null })) } }));
      }
      if (tvMore[2] === "shelf") {
        const { rows, unreadable } = await shelfState(env);
        let readingN = null;
        if (findOn(env) || guardianOn(env)) { try { readingN = { n: await readingCount(env) }; } catch { readingN = { n: null }; } }
        return roomPage(renderTvShelf({ base, room, unreadable, reading: readingN, favorites: favsHere(env),
          rows: rows.map((r) => ({ id: r.id, title: r.title ?? r.id, dj: (r.dj && findDj(env, r.dj)?.name) || r.dj || null,
            runtime: r.runtime ?? null, catalog: r.catalog ?? null, image: r.image ?? null })) }));
      }
      const slugKey = house(env).djs[tvMore[3]]?.key ?? tvMore[3];
      const who = house(env).djs[slugKey];
      if (!who || who.archiveOnly || !dialsOf(slugKey).length || !env.HOUSE) {
        return new Response(null, { status: 303, headers: { location: `${base}/tv${room ? `?room=${room.slug}` : ""}`, "cache-control": "no-store" } });
      }
      const cfgT = parseEndless(env);
      let stT = null;
      try { stT = cfgT?.mode === "live" ? await endlessLoad(env) : null; } catch { stT = null; }
      const runsLeft = cfgT ? (stT?.day === houseDay(env, Date.now()) ? Math.max(0, cfgT.dailyRuns - (stT.runs ?? 0)) : cfgT.dailyRuns) : 0;
      return roomPage(renderTvTune({ base, room, dj: { key: slugKey, name: who.name }, action: `${base}/${slugKey}/tune`,
        dials: tuneDials(env, slugKey), runsLeft }));
    }
    // WHAT IS PLAYING, FOR A PAGE THAT WENT OUT WITHOUT IT (2026-09-12). The
    // presets page draws first when Spotify is slow and asks here after; the
    // answer is what the page would have drawn: which band, what track,
    // which speaker. Keyed, GET, no-store; before the DJ catch-all, so
    // "playing" is never read as a DJ.
    // AND THE TV PAGE'S LOOK (MC-46, tv.js): `/tv/now?room=<slug>` is the same
    // answer, said for one room in the words its band shows.
    // THE LOOKS (…/playing and …/tv/now) are answered in looks.js, before
    // this function: worker.js sends them there.

    // WHICH DJ? (the owner, 2026-10-01: "replace every dj on one map with
    // this"), behind the DJs tab's "?" where the 2026-09-30 map was, at the
    // map's address. Every DJ's card grouped by the rule they pick by: WHICH
    // for the words, GLANCE for years, hits and set, DJ_ASKS for the ask, and
    // the config for where a set goes — no service read, as cheap as the tab.
    const djMap = url.pathname.match(/^\/buttons\/([A-Za-z0-9_-]{8,128})\/djs\/map$/);
    if (djMap) {
      const key = env.PROGRAM_LIBRARY_KEY;
      if (!key || !sameSecret(djMap[1], key)) return notFound();
      if (request.method !== "GET") return roomRefuse(405, "This page only answers GET.");
      // In the page's own order (WHICH's), not the roster's.
      const order = Object.keys(WHICH);
      const roster = house(env).roster.filter((d) => GLANCE[d.key] && WHICH[d.key])
        .sort((x, y) => order.indexOf(x.key) - order.indexOf(y.key));
      const ecfg = parseEndless(env);
      const live = ecfg?.mode === "live" ? ecfg.presets : [];
      return roomPage(renderWhichDj({ base: `/buttons/${key}`, now: GLANCE_NOW, scripts: WHICH_SCRIPTS,
        djs: roster.map((d) => ({ key: d.key, name: d.name, ...WHICH[d.key], ...GLANCE[d.key],
          ask: DJ_ASKS[d.key]?.asks?.[0] ?? null, writes: !!VOICE_WRITERS[d.key] })),
        needs: WHICH_NEEDS,
        presets: {
          requests: roomRoster(env).filter((t) => t.guest && t.live).map((t) => ({ btn: t.btn, catalog: t.catalog })),
          lane: live.find((p) => p.lane)?.button ?? null,
          house: live.filter((p) => !p.lane).map((p) => p.button).sort((x, y) => x - y),
          never: roster.filter((d) => d.endless === false).map((d) => d.name),
        },
        ...(await tabState(env)) }));
    }

    // THE DJs TAB (MC-14, 2026-09-11). Declared before the DJ page's
    // catch-all below, so "djs" is this page and never a DJ of that name.
    // Names and states only — no service is read — so it is the cheapest
    // page in the house.
    const deck = url.pathname.match(/^\/buttons\/([A-Za-z0-9_-]{8,128})\/djs$/);
    if (deck) {
      const key = env.PROGRAM_LIBRARY_KEY;
      if (!key || !sameSecret(deck[1], key)) return notFound();
      if (request.method !== "GET") return roomRefuse(405, "The DJs page only answers GET.");
      const show = url.searchParams.get("show");
      // Whose set is on each live guest, by DJ (the owner, 2026-09-13): a KV
      // read a guest, none while every guest is dark. A failed read names
      // nobody, so the row falls back to Crate or Ask, never a wrong number.
      const onGuests = {};
      for (const hold of Object.values(await guestHolders(env))) {
        if (hold.failed || !hold.on?.dj) continue;
        (onGuests[hold.on.dj] ??= []).push({ btn: hold.guest.btn, name: hold.guest.name ?? null, catalog: hold.guest.catalog });
      }
      // And what the speakers hold on 3 to 12, as the phone last read them:
      // a DJ's older set there shows its number too (2026-09-14). A KV read
      // a speaker.
      const boxes = parseSpeakers(env);
      const recs = await readReadings(env, boxes);
      // The ▶ on an asked set (2026-10-09): the picked speaker, and the Tidal
      // guest's key while the helper can press it.
      const dl = await deckLane(env, request);
      const tidalHeld = Object.values(onGuests).flat().find((g) => g.catalog === "tidal");
      return roomPage(renderDeck({
        base: `/buttons/${key}`, tiles: roomRoster(env), onGuests, endlessOn: await endlessOnDeck(env),
        ...dl, device: dl.device ?? (await pickCheap(env, request))?.name ?? speakerFor(request, env) ?? null,
        guestKey: tidalHeld ? await helperKeyFor(env, request, tidalHeld.btn) : null,
        speakers: boxes.map(({ name, slug }) => ({ name, slug })), readings: recs,
        show: show === "wall" || show === "bench" ? show : null,
        ...(await tabState(env)), hmark: await helperView(env),
      }));
    }
    // THE MANIFEST (MC-14): what Add to Home Screen reads. It opens on the
    // Speakers tab since 2026-09-27 (the owner). Keyed like the
    // pages, because its start_url names the key; the icons it points at are
    // public. scope is the whole site so the Shelf, on its other prefix,
    // stays inside the app rather than bouncing out to the browser.
    const manifest = url.pathname.match(/^\/buttons\/([A-Za-z0-9_-]{8,128})\/manifest\.webmanifest$/);
    if (manifest) {
      const key = env.PROGRAM_LIBRARY_KEY;
      if (!key || !sameSecret(manifest[1], key)) return notFound();
      return new Response(JSON.stringify({
        name: "fmwax", short_name: "fmwax",
        description: "The house's presets, DJs, shelf and speakers.",
        start_url: `/buttons/${key}/wiim`, scope: "/", display: "standalone",
        background_color: "#EDEDE9", theme_color: "#2C3E5C",
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
        ],
      }), { headers: { "content-type": "application/manifest+json", "cache-control": "no-store",
        "x-robots-tag": "noindex, nofollow" } });
    }
    // THE PROGRAMME PAGE, INSIDE THE APP (MC-14, the owner: "no way back from
    // the program notes"). The same record and the same renderer as the
    // public page, with the bar and a way back: to the DJ named by ?from=,
    // or to the Shelf. Keyed and no-store like every room page; the public
    // page is untouched and still links nowhere.
    const keyedProg = url.pathname.match(/^\/buttons\/([A-Za-z0-9_-]{8,128})\/programs\/([a-z0-9-]{1,64})$/);
    if (keyedProg) {
      const key = env.PROGRAM_LIBRARY_KEY;
      if (!key || !sameSecret(keyedProg[1], key)) return notFound();
      if (request.method !== "GET") return roomRefuse(405, "A program page only answers GET.");
      const rec = await env.PROGRAMS?.get(`program:${keyedProg[2]}`, { type: "json" });
      if (!rec) {
        return roomRefuse(404,
          "No program here. If it was just published, wait a minute and refresh — " +
          "it takes that long to reach every location.");
      }
      let onAir = false;
      try {
        onAir = !!rec.playlistId &&
          (await env.PROGRAMS.get(`current:${rec.playlistId}`)) === rec.slug;
      } catch { /* unknown reads as off */ }
      const base = `/buttons/${key}`;
      const from = url.searchParams.get("from");
      const h = house(env);
      const fromDj = from === "archive" ? { key: "archive", name: ROOM_ARCHIVE_TILE.name }
        : from && h.djs[from] ? h.djs[from] : null;
      // The Shelf's filter it was opened from (2026-09-24), display only and
      // checked like the forms check it, so every way back returns there.
      const filter = shelfFilter(url.searchParams.get("dj"), url.searchParams.get("svc"), url.searchParams.get("q"));
      // Its controls (2026-09-23): what the Shelf's card gave up. The Shelf's
      // own facts for this one row — where it would load, whether it is on
      // air — and the Shelf's forms, which land back on the Shelf.
      let actions = null;
      try {
        const st = await shelfState(env);
        const found = st.rows.find((r) => r.id === rec.slug) ?? null;
        // The listing carries no playlist id (the Shelf stopped reading every
        // record with the grid); this page has the record, so the "recorded
        // on another service" check gets it here.
        const row = found && rec.playlistId
          ? { ...found, playlistId: String(rec.playlistId), elsewhere: shelfElsewhere(env, { ...found, playlistId: String(rec.playlistId) }) }
          : found;
        if (row) {
          const rooms = parseRoomDevices(env);
          actions = {
            row, live: st.onAir.has(row.id), open: st.open, archiveBtn: house(env).archive?.btn ?? null,
            action: `/notes/${key}/activate`, remove: { action: `/notes/${key}/unkeep` }, filter,
            play: catalogAvailable(env, "spotify") ? { action: `/notes/${key}/play`, devices: rooms,
              device: (await pickCheap(env, request))?.name ?? speakerFor(request, env),
              ...(await shelfTidalKey(env, request)) } : null,
          };
          // ITS OWN PLAYLIST (listen.js): the fold while it has none and can
          // have one, and what the last press said (?listen=, one of ours).
          const said = String(url.searchParams.get("listen") ?? "");
          const state = /^(ok|had|busy|quota|no|failed|removed|stays|none)$/.test(said) ? said : null;
          const make = catalogAvailable(env, "spotify") && !listenId(rec) && listenable(rec);
          const has = !!listenId(rec);
          if (state || make || has) {
            actions.listen = { state, from: fromDj?.key ?? null, action: make ? `/notes/${key}/listen` : null,
              remove: has ? `/notes/${key}/unlisten` : null };
          }
        }
      } catch { /* the page reads without its controls */ }
      return roomPage(renderProgram(rec, { onAir, actions, shell: {
        base, ...(await tabState(env)), active: fromDj ? "djs" : "shelf",
        back: fromDj ? { href: `${base}/${fromDj.key}`, label: fromDj.name }
          : { href: `/notes/${key}${shelfFilterQs(filter, "?")}`, label: "Shelf" },
      } }));
    }
    // ABOUT THIS SONG (MC-43): the view the bar's panel shows when its chip is
    // tapped, as HTML for the panel's script (as Tune's form is). One read of
    // the program record when the song comes from a Shelf page; no Spotify
    // call. The title and artist come from the bar, which read them from
    // Spotify; they are escaped into the view and encoded into the link.
    // FIND MORE (readfind.js): a press on the button, from the bar's panel
    // (a fetch, answered as JSON) or the TV's Read more page (a form, sent
    // back to that page). It files a job for the curator and rings it; no
    // Spotify call. Only from the house's own pages.
    const roomFind = url.pathname.match(/^\/buttons\/([A-Za-z0-9_-]{8,128})\/readfind$/);
    if (roomFind) {
      const key = env.PROGRAM_LIBRARY_KEY;
      if (!key || !sameSecret(roomFind[1], key)) return notFound();
      if (request.method !== "POST") return roomRefuse(405, "Find more takes a POST, from the house's own pages.");
      const json = /\bapplication\/json\b/.test(request.headers.get("accept") ?? "");
      const origin = request.headers.get("origin");
      if (json ? origin !== url.origin : origin && origin !== "null" && origin !== url.origin) {
        return roomRefuse(403, `This was sent from ${origin ?? "nowhere"}, not from ${url.origin}.`);
      }
      let form = null;
      try { form = await request.formData(); } catch { form = null; }
      const song = { title: String(form?.get("t") ?? "").slice(0, 300), artist: String(form?.get("a") ?? "").replace(/\s+/g, " ").trim().slice(0, 200),
        album: String(form?.get("al") ?? "").slice(0, 200) };
      let out;
      try { out = await fileFind(env, song, { ring: (id) => emitRequestEvent(env, id) }); } catch { out = { code: "failed" }; }
      if (json) {
        return new Response(JSON.stringify({ ok: out.code === "asked" || out.code === "more", code: out.code, say: FIND_SAY[out.code] ?? FIND_SAY.failed }), { headers: {
          "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
      }
      const rs = /^[a-z0-9-]{1,40}$/.exec(String(form?.get("room") ?? ""))?.[0] ?? "";
      return new Response(null, { status: 303, headers: { "cache-control": "no-store", location:
        `/buttons/${key}/tv/read?${rs ? `room=${rs}&` : ""}a=${encodeURIComponent(song.artist)}&t=${encodeURIComponent(song.title)}` +
        `${song.album ? `&al=${encodeURIComponent(song.album)}` : ""}&fc=${out.code}` } });
    }
    const roomAbout = url.pathname.match(/^\/buttons\/([A-Za-z0-9_-]{8,128})\/about$/);
    if (roomAbout) {
      const key = env.PROGRAM_LIBRARY_KEY;
      if (!key || !sameSecret(roomAbout[1], key)) return notFound();
      if (request.method !== "GET") return roomRefuse(405, "This is read with a GET, from the bar's panel.");
      const q = url.searchParams;
      const title = String(q.get("t") ?? "").slice(0, 300);
      const artist = String(q.get("a") ?? "").replace(/\s+/g, " ").trim().slice(0, 300);
      const slug = String(q.get("slug") ?? "");
      let stop = null, page = null, dj = null;
      if (/^[a-z0-9-]{1,64}$/.test(slug)) {
        let rec = null;
        try { rec = await programsKV(env).get(`program:${slug}`, { type: "json" }); } catch { rec = null; }
        stop = rec ? aboutStop(rec, q.get("uri"), title) : null;
        if (stop) {
          const who = programDj(env, rec.dj);
          dj = who?.name ?? null;
          page = `/buttons/${key}/programs/${encodeURIComponent(slug)}${who?.key ? `?from=${encodeURIComponent(who.key)}` : ""}#stop-${stop.index + 1}`;
        }
      }
      let kind = curatorKind(env);
      if (!kind) { try { kind = assistantOf(await readToolList(env)); } catch { kind = null; } }
      // SONG FACTS, GENIUS, LAST.FM (2026-12-13, the owner: the TV had them
      // and the phone did not): as the TV's song door asks them (songInfo),
      // kept by the house, so a song the TV showed opens at once here.
      // READ MORE (readmore.js): the Guardian's pieces about the artist, kept
      // by artist, so only the first look at an artist waits for it.
      // FIND MORE (readfind.js): the web's pieces for this song, or the button.
      const isrc = String(q.get("isrc") ?? "");
      const [info, read0, find0] = await Promise.all([
        (isrc || (title && artist)) && songLookupAllowed()
          ? songInfo(env, { isrc, ms: Number(q.get("ms")) || 0, title, artist, album: String(q.get("al") ?? "") }).catch(() => null) : null,
        artist && guardianOn(env) ? readMore(env, artist).catch(() => null) : null,
        findState(env, { title, artist, album: String(q.get("al") ?? "").slice(0, 200) }).catch(() => null),
      ]);
      let read = read0, find = find0;
      // Pieces the owner removed on the Shelf's Reading are not shown (readindex.js).
      const hidden = (read || find?.items || find?.also) ? await hiddenSet(env) : new Set();
      if (read) read = { ...read, items: unhidden(read.items, "guardian", hidden) };
      find = findLined(findShown(find, hidden));
      return new Response(aboutView({ title, artist, stop, page, dj, ask: askLink(kind, title, artist), read,
        find: find ? { ...find, album: String(q.get("al") ?? "").slice(0, 200) } : null,
        facts: info?.facts ?? null, genius: info?.genius ?? null, extra: info?.extra ?? null }),
        { headers: roomHeaders });
    }
    const roomDj = url.pathname.match(/^\/buttons\/([A-Za-z0-9_-]{8,128})\/([a-z0-9-]{1,40})$/);
    if (roomDj) {
      const key = env.PROGRAM_LIBRARY_KEY;
      if (!key || !sameSecret(roomDj[1], key)) return notFound();
      if (request.method !== "GET") return roomRefuse(405, "A DJ's page only answers GET.");
      const base = `/buttons/${key}`;
      const slugKey = roomDj[2];
      const budget = { remaining: 40 };
      const envB = withBudget(env, budget);

      if (slugKey === "archive") {
        // No archive button in this house means no card for it either, and a
        // page that says "button 6 plays this" about a preset that does not
        // must not be reachable by typing the address.
        const slot = house(env).archive;
        if (!slot) return roomRefuse(404, "This house has no archive preset.");
        let takes = [];
        // The card explains that the slot points at a file this server serves
        // and that its last three entries play on a loop. When the key is gone
        // that sentence is false and /archive/<id>.m3u answers 404 — so the
        // missing case has to be its own, or the page describes a mechanism
        // that is not running.
        let archiveProblem = null;
        let station = null;
        const akey = env.ARCHIVE_M3U_KEY || ARCHIVE.key;
        try {
          // A ROTATING SET is what the button holds if one is parked: the whole
          // set, not the three the speaker happens to have. The page says which
          // three are up, because that is the thing a person standing in the
          // room cannot tell from the list.
          station = await readStation(env, akey);
          if (station) {
            const { byRef } = await loadArchive(env, null);
            const win = stationWindow(station, Date.now());
            const upNow = new Set(win.refs);
            takes = station.refs.map((r, i) => {
              const t = byRef.get(r);
              return {
                n: i + 1,
                title: t ? `${t.artist} - ${t.song} (${t.venue}, ${t.date})` : r,
                artists: "",
                dur: t?.seconds ? archiveClock(t.seconds) : "",
                now: upNow.has(r),
              };
            });
            if (!takes.length) archiveProblem = { kind: "empty" };
          }
        } catch { station = null; }
        // THE SHELF (2026-09-07): every set parked here has a page now, and
        // the archive's DJ lists them like any other. "Live" is the archive
        // pointer — the page that names what preset 6 holds this minute.
        let archiveShelf = null;
        let archiveFlash = null;
        try {
          const currentSlug = await programsKV(env).get(`current:archive:${akey}`);
          const summaries = await listProgramSummaries(env).catch(() => []);
          archiveShelf = await shelfFor(env, house(env).djs[ARCHIVE_DJ], summaries, currentSlug, { base, from: "archive" });
          const put = url.searchParams.get("put");
          // flashFor returns the sentence; the DJ page wants it as lines, the
          // same wrapping the DJ route does.
          const line = put ? flashFor(put, summaries, new Set(currentSlug ? [currentSlug] : [])) : null;
          if (line) archiveFlash = { lines: [line] };
        } catch { /* the page stands without its shelf */ }
        try {
          if (station) { /* the set is what the button holds */ }
          else {
          const raw = await tokensKV(env).get(`m3u:${akey}`);
          if (raw == null) archiveProblem = { kind: "missing" };
          else {
            takes = parseM3uEntries(raw)
              .map((t, i) => ({ n: i + 1, title: t.title, artists: "",
                dur: t.secs ? archiveClock(t.secs) : "" }));
            if (!takes.length) archiveProblem = { kind: "empty" };
          }
          }
        } catch { archiveProblem = { kind: "unreachable" }; }
        return roomPage(renderDjRoom({
          base, notesHref: `/notes/${key}`, ...(await tabState(env)),
          remove: { action: `/notes/${key}/unkeep` },
          dj: { key: "archive", name: ROOM_ARCHIVE_TILE.name, btn: slot.btn,
            unit: "takes", summary: ROOM_ARCHIVE_TILE.summary },
          tile: { name: ROOM_ARCHIVE_TILE.name, count: takes.length || null,
            runtime: null, cover: null },
          tracks: takes, premise: null, shelf: archiveShelf, devices: [],
          defaultDevice: "", archive: true, lastLoaded: null,
          flash: helperKeyWords(helperKeyFlash(env, url)) ? { lines: [...(archiveFlash?.lines ?? []), helperKeyWords(helperKeyFlash(env, url))] } : archiveFlash,
          hkey: await helperKeyFor(env, request, slot.btn),
          activate: { action: `/notes/${key}/activate` },
          // The archive's own DJ writes these now, and they name the shapes
          // that exist here — a night, a song across the years, a room.
          asks: DJ_ASKS[ARCHIVE_DJ] ?? DJ_ASKS.archive, problem: archiveProblem,
          // AND IT TAKES REQUESTS. The composer is drawn here on the same
          // switch as everywhere else; what makes it possible is that a set of
          // any length now plays, so an ask has somewhere to land.
          composer: env.REQUESTS_ENABLED === "true" && env.STATION
            ? { action: `${base}/archive/request` } : null,
          auto: env.AUTOFULFILL_ENABLED === "true",
          station: station
            ? { title: station.title, takes: station.refs.length, loop: station.loop !== false }
            : null,
        }));
      }

      // "guest" is reserved (MC-18): the guest presets are not a DJ and have
      // no page of their own yet; the presets page is where they are.
      if (slugKey === "guest") {
        return roomRefuse(404,
          "The guest presets are not a DJ. They are on the presets page, one band each.");
      }
      const dj = house(env).djs[slugKey];
      // A MERGED DJ'S OLD KEY (2026-10-13): /sunny is Vibe's page, at Vibe's
      // own address, so every comparison below with the ledger's key holds.
      if (dj && dj.key !== slugKey) {
        return new Response(null, { status: 301, headers: { location: `${base}/${dj.key}${url.search}`, "cache-control": "no-store" } });
      }
      if (!dj) {
        // A RENAMED DJ'S OLD ADDRESS (Codex's review, 2026-10-09): /dj-stax is
        // one of Stax's aliases, so it opens Stax's page rather than a 404
        // (Soul's since the merges, 2026-10-13).
        const was = Object.values(house(env).djs).find((d) => (d.aliases ?? []).some((a) => a.toLowerCase() === slugKey));
        if (was && request.method === "GET") {
          return new Response(null, { status: 301, headers: { location: `${base}/${was.key}${url.search}`, "cache-control": "no-store" } });
        }
        return roomRefuse(404,
          `No DJ named "${slugKey.slice(0, 60)}" here. The DJs tab has every one of them.`);
      }
      // One page per DJ. The archive's DJ has the archive's page; the persona
      // rendered as a plain DJ page would show no preset and no shelf.
      if (dj.archiveOnly) {
        return new Response(null, {
          status: 302, headers: { location: `${base}/archive`, "cache-control": "no-store" } });
      }
      // WHERE THIS DJ'S SETS ARE (MC-18 stage 4). Null for a DJ on a preset
      // and while every guest is dark, and then the page is what it was: the
      // preset, or the crate. Otherwise per service, Spotify first: the live
      // guest while its record names this DJ, else their crate there.
      const holders = dj.button ? {} : await guestHolders(env);
      const places = djPlaces(dj, holders);
      const place = places ? (places[0] ?? null) : null;
      const viewCat = places ? (place?.catalog ?? null) : dj.catalog;
      // Their preset's playlist, or their own crate (MC-11) — `dj.alias` is
      // whichever they have, so this page shows a benched DJ what is in their
      // crate instead of the empty page it used to render.
      const pid = places ? (place?.pid ?? null) : configuredPlaylistId(env, dj.alias);
      // NULL, not 0. The sentinel made a benched DJ an integer, so every
      // `Number.isInteger(dj.btn)` branch downstream drew a preset they do not
      // have: a ghost "0" behind the name, a pill linking at /wall/0, and — on
      // a Tidal crate — "press 0 on the remote" (Codex, 2026-09-09).
      const btn = dj.btn ?? null;

      // Contents and cover, read fresh — this page IS the close look — and the
      // tile cache refreshed from the same read so the grid agrees with it.
      let tracks = [];
      let liveUris = null;
      let tile = null;
      // Why the list might be empty, so the page can say. An empty playlist,
      // a deleted one and a Spotify outage used to render identically — a
      // header, a Play form and no tracks — and only one of those is empty.
      let problem = null;
      // The note gates the player read for every DJ (the player is Spotify's)
      // and the tracklist read only for a DJ on a Spotify preset.
      const spotifyNote = await throttledUntil(env);
      let throttle = (viewCat ?? "spotify") === "spotify" ? spotifyNote : null;
      const djPlayingP = spotifyNote
        ? Promise.resolve({ unknown: true, throttledUntil: spotifyNote })
        : housePlayer(envB, { deadlineMs: PLAYER_DEADLINE_MS })
          .then(roomPlaying).catch(() => ({ unknown: true }));
      const djSummariesP = listProgramSummaries(env).catch(() => []);
      // Started here, awaited far below. Both are independent round trips that
      // used to run one after another only because that is the order the page
      // needs them in, and neither has to agree with the playlist read: the
      // device memory is a UI convenience, and a ledger row that arrives a
      // moment early reads as pending — a card that says so and refreshes
      // itself. What is NOT hoisted is deliberate and explained below.
      const ledgerP = env.STATION
        ? station(envB, "list", { dj: slugKey }).catch(() => null)
        : Promise.resolve(null);
      // (The wait in words is put on the problem after the read, below.)
      // The tracklist read is cached for a minute and a half (`items:`),
      // because this page refreshes itself while a request is in flight and
      // was reading the playlist from Spotify on every refresh — three calls
      // a time, all evening, against a development-mode quota that ran out
      // (2026-09-06). Every write through this server deletes the entry with
      // the tile's, so the cache can only be stale about edits made in the
      // Spotify app, and only for ninety seconds.
      let handEdited = null;
      let cachedItems = null;
      if (pid) {
        try { cachedItems = await programsKV(env).get(`items:${pid}`, { type: "json" }); } catch { /* cache */ }
        if (cachedItems && Date.now() - (cachedItems.at ?? 0) >= ITEMS_TTL_MS) cachedItems = null;
      }
      if (pid && throttle) {
        // Throttled: the cached tracklist if there is one, and the problem
        // line either way — Play is refused while the note stands. Nothing
        // is read from Spotify.
        if (cachedItems) {
          tracks = cachedItems.tracks.map((t) => ({ ...t, now: false }));
          liveUris = cachedItems.liveUris; tile = cachedItems.tile;
        }
        problem = { kind: "throttled" };
      } else if (pid && cachedItems) {
        tracks = cachedItems.tracks.map((t) => ({ ...t, now: false }));
        liveUris = cachedItems.liveUris; tile = cachedItems.tile;
        if (!tracks.length) problem = { kind: "empty" };
      } else if (pid) {
        try {
          const cat = catalogFor(envB, viewCat);
          const [meta, read] = await Promise.all([
            cat.playlist(pid),
            playlistItems(cat, pid, budget, 200),
          ]);
          tracks = read.items.map((t, i) => ({
            n: i + 1,
            title: t?.name ?? "(unreadable)",
            artists: (t?.artists ?? []).map((a) => a.name).join(", "),
            dur: t?.duration_ms ? clock(t.duration_ms) : "",
            uri: t?.uri ?? null, now: false,
          }));
          // The verification identities, NOT the display list: a relinked
          // track's original lives in linked_from (the same equivalence
          // verifySequence honors), and an unreadable item stays null so
          // the card can refuse to guess instead of hashing a hole.
          liveUris = read.items.map((t) => t?.linked_from?.uri ?? t?.uri ?? null);
          tile = { name: meta.name ?? dj.name, count: read.total,
            runtime: totalDuration(read.items.filter(Boolean)),
            cover: pickImage(meta.images) ?? null, at: Date.now() };
          await writeTiles(env, { [pid]: tile });
          try {
            await programsKV(env).put(`items:${pid}`,
              JSON.stringify({ tracks, liveUris, tile, at: Date.now() }), { expirationTtl: ITEMS_TTL_MS / 1000 });
          } catch { /* cache */ }
          if (!tracks.length) problem = { kind: "empty" };
          // Edited in the service's own app since this server wrote it. The
          // whole list is in hand here, so this is the exact comparison rather
          // than the tile's count — and it drops the programme pointer, which
          // is what stops a public page claiming a set that is no longer on
          // the playlist.
          handEdited = await driftOf(env, pid, {
            uris: liveUris.filter(Boolean),
          });
        } catch (err) {
          // The 429 that started the note is the first "throttled", not an
          // outage: the next view finds the note before it reads.
          problem = { kind: err?.status === 404 ? "missing" : err?.status === 429 ? "throttled" : "unreachable" };
          if (err?.status === 429) throttle = await throttledUntil(env);
        }
      } else {
        // On no guest now (MC-18 stage 4) is its own story: their sets go to
        // the guests, and another set holds each.
        problem = { kind: places ? "offguest" : "unconfigured" };
      }
      if (problem?.kind === "throttled" && throttle) problem.wait = waitWords(minutesLeft(throttle));

      // A DJ ON BOTH REQUESTS PRESETS (MC-18) shows the second under the
      // first, with the link that opens it where it can be played. Read
      // through the same cache as the first, best-effort: a page without its
      // second list is still the page. Spotify's is never read while the
      // note stands.
      let second = null;
      const secondPlace = places ? (places[1] ?? null) : null;
      if (secondPlace) {
        const other = secondPlace.catalog;
        const pid2 = secondPlace.pid;
        if (pid2 && !(other === "spotify" && throttle)) {
          try {
            let got = null;
            try { got = await programsKV(env).get(`items:${pid2}`, { type: "json" }); } catch { /* cache */ }
            if (got && Date.now() - (got.at ?? 0) >= ITEMS_TTL_MS) got = null;
            let list2, count2;
            if (got) { list2 = got.tracks; count2 = got.tile?.count ?? got.tracks.length; }
            else {
              const cat2 = catalogFor(envB, other);
              const read2 = await playlistItems(cat2, pid2, budget, 200);
              list2 = read2.items.map((t, i) => ({
                n: i + 1, title: t?.name ?? "(unreadable)",
                artists: (t?.artists ?? []).map((a) => a.name).join(", "),
                dur: t?.duration_ms ? clock(t.duration_ms) : "", uri: t?.uri ?? null, now: false,
              }));
              count2 = read2.total;
              try {
                await programsKV(env).put(`items:${pid2}`, JSON.stringify({
                  tracks: list2, liveUris: read2.items.map((t) => t?.uri ?? null),
                  tile: { count: read2.total }, at: Date.now() }), { expirationTtl: ITEMS_TTL_MS / 1000 });
              } catch { /* cache */ }
            }
            second = { catalog: other, service: catalogFor(env, other).label,
              guest: secondPlace?.kind === "guest"
                ? { btn: secondPlace.guest.btn, name: secondPlace.guest.name ?? null,
                    since: sinceWords(houseClockWords(env, secondPlace.on?.at)) } : null,
              tracks: list2, count: count2, pid: pid2,
              liveUris: got ? (got.liveUris ?? []) : list2.map((t) => t.uri),
              href: serviceLink("playlist", pid2)?.href ?? null };
          } catch { /* the page stands without it; a request on it reads as unverified */ }
        }
        // WHAT IT HOLDS, IN WORDS (the owner, 2026-09-11): a block reading
        // "17 tracks on Tidal" over a request row reading "ready" was two
        // halves of one story on one screen. The same two pointers the
        // primary block reads — the ask that produced the set, and the
        // programme loaded there — so the block can name its set, and the
        // request row can retire against it the way it retires against the
        // primary. Best-effort: without them the block still lists.
        if (second) {
          try {
            const kv2 = programsKV(env);
            const [ask2, cur2] = await Promise.all([
              kv2.get(`ask:${second.pid}`, { type: "json" }).catch(() => null),
              kv2.get(`current:${second.pid}`).catch(() => null),
            ]);
            if (ask2?.text) {
              second.ask = { text: String(ask2.text), requestId: ask2.requestId ?? null,
                at: askDay(env, ask2.at) };
            }
            if (cur2) {
              const rec2 = await kv2.get(`program:${cur2}`, { type: "json" }).catch(() => null);
              second.loaded = { slug: cur2, title: rec2?.title ?? cur2,
                href: `${base}/programs/${cur2}?from=${encodeURIComponent(slugKey)}` };
              // The pointer is best-effort; the kept record keeps its own
              // copy of the words, as on the primary.
              if (!second.ask && rec2?.requestId && rec2?.ask?.text) {
                second.ask = { text: String(rec2.ask.text), requestId: rec2.requestId,
                  at: askDay(env, rec2.ask.at) };
              }
            }
          } catch { /* the block still lists; it just cannot name its set */ }
        }
      }

      // Premise: the programme on the button when there is one, the recorded
      // ask when there is not, nothing otherwise — never an invented reason.
      let premise = null;
      let lastLoaded = null;
      let currentSlug = null;
      // The ask pointer is read once for the whole page: the premise shows
      // it, and the request card's "superseded" is DERIVED from it — a ready
      // record whose playlist now answers to a different ask is not this
      // request any more, however intact its row looks.
      let askRec = null;
      let askReadFailed = false;
      // These two stay BEHIND the playlist read, and only run beside each
      // other. Both describe what the button holds, and the ready state is
      // derived by comparing them against that read — so a pointer captured
      // BEFORE a write that the tracklist then sees after it would have the
      // page call somebody else's set "changed since" (your set drifted)
      // instead of "superseded" (something else took the button). One round
      // trip saved is not worth a page that says the wrong one of those.
      const askP = pid
        ? programsKV(env).get(`ask:${pid}`, { type: "json" })
            .then((rec) => ({ rec })).catch(() => ({ failed: true }))
        : Promise.resolve({ rec: null });
      const currentP = pid
        ? programsKV(env).get(`current:${pid}`)
            .then((slug) => ({ slug })).catch(() => ({ failed: true }))
        : Promise.resolve({ slug: null });
      const askOut = await askP;
      askRec = askOut.rec ?? null;
      askReadFailed = !!askOut.failed;
      try {
        const kv = programsKV(env);
        const cur = await currentP;
        // Rethrown rather than treated as "nothing loaded": an unreadable
        // pointer is an outage, and the branch below reads a null pointer as
        // the fact that no programme is on the button.
        if (cur.failed) throw new Error("pointer unreadable");
        currentSlug = cur.slug ?? null;
        if (currentSlug) {
          const rec = await kv.get(`program:${currentSlug}`, { type: "json" });
          const href = `${base}/programs/${currentSlug}?from=${encodeURIComponent(slugKey)}`;
          // The slug rides along so the card can tell "this request's page IS
          // what the button holds" apart from "a page is loaded" — the merge
          // that folds the request card away must not fire on a lookalike.
          // "Now loaded" is a claim, so it is checked: the live tracklist against
          // the programme's own recorded tracks, in order. Equal, the line says
          // now; anything else — a hand edit in the app, a read with holes or a
          // cap — says "loaded earlier", which is what the pointer knows.
          const recUris = (rec?.sections ?? []).flatMap((sec) =>
            (sec.tracks ?? []).map((t) => t?.uri).filter(Boolean));
          const still = recUris.length > 0 && Array.isArray(liveUris)
            && liveUris.length === recUris.length && liveUris.every((u, i) => u && u === recUris[i])
            && !(tile && tile.count > liveUris.length);
          lastLoaded = { title: rec?.title ?? currentSlug, href, slug: currentSlug, still };
          const gist = standfirst(rec?.thesis);
          // A set KEPT from the ask that is still recorded on this button: the
          // person's typed words win the slot. The record's standfirst is a
          // good line ABOUT the set, and the ask is what was actually asked —
          // preferring the record here would replace somebody's own words with
          // a paraphrase of them at the moment they chose to keep it.
          const keptFromThisAsk = rec?.requestId && askRec?.requestId &&
            rec.requestId === askRec.requestId;
          // `requestId` rides on the premise wherever the premise IS an ask:
          // the page retires a request's card only when what stands in for it
          // demonstrably tells that request's story, and matching ids is the
          // demonstration. A gist carries none — it is about the programme,
          // not the ask — so nothing retires against it.
          if (keptFromThisAsk && askRec?.text) {
            premise = { label: "The ask", text: String(askRec.text),
              tag: askedTag(env, askRec.at),
              readHref: href, requestId: askRec.requestId };
          } else if (!askRec && rec?.requestId && rec?.ask?.text) {
            // The pointer is best-effort and can be lost; the kept record
            // keeps its own copy of the words precisely so a page can still
            // show them. Only when the pointer is ABSENT — a pointer naming a
            // newer request means the button was re-asked, and this old copy
            // must not shout over that.
            premise = { label: "The ask", text: String(rec.ask.text),
              tag: askedTag(env, rec.ask.at),
              readHref: href, requestId: rec.requestId };
          } else if (gist) {
            premise = { label: "Program premise", text: gist,
              tag: "from the program record", readHref: href };
          }
        } else if (askRec?.text) {
          // No page: the set's own title and line ride along when its DJ
          // named it (setwords.js, 2026-12-05).
          const set = askSet(askRec);
          premise = { label: "The ask", text: String(askRec.text),
            tag: askedTag(env, askRec.at),
            readHref: null, requestId: askRec.requestId ?? null, ...(set ? { set } : {}) };
        }
      } catch { /* absent beats wrong */ }

      const shelf = await shelfFor(env, dj, await djSummariesP, currentSlug, { base, from: slugKey });

      const playing = await djPlayingP;
      // The header's circle is a pause while THIS button plays — read from the
      // player, or from the 303 a press just came back through: Spotify's
      // state can lag the press by a second, and a Play that just succeeded
      // showing a play glyph again would read as a failure.
      const onThisButton = !!(playing && !playing.unknown && pid && playing.pid === pid);
      const playingHere = onThisButton || url.searchParams.get("played") === "ok";
      const nowPlaying = onThisButton && playing.track
        ? `${playing.track}${playing.artists ? ` — ${playing.artists}` : ""}` : null;
      if (onThisButton && playing.uri) {
        // Only when the URI appears ONCE. A playlist may hold the same track
        // twice — replace_playlist allows it, and a programme comparing two
        // takes is the case that invites it — and Spotify's player says which
        // track is playing, never which position. Marking both put
        // aria-current on two rows and told a reader the set was in two places
        // at once; naming neither is the honest reading of what is known.
        const hits = tracks.filter((t) => t.uri === playing.uri);
        if (hits.length === 1) hits[0].now = true;
      }

      // The play outcome, back from the 303. Codes only — the URL is editable,
      // so everything printed is composed here, and the device is echoed only
      // when it is one the form could actually have sent.
      let flash = null;
      // A load that happened from THIS page, come back through the 303. The
      // shelf's own helper decides what to say, and it reads the `current:`
      // pointer rather than the query — the same reasoning as on the shelf: a
      // ?put= left in history must not announce a set that has moved on.
      const putLine = url.searchParams.get("put")
        ? flashFor(url.searchParams.get("put"), await djSummariesP,
          new Set(currentSlug ? [currentSlug] : []))
        : null;
      const undoParam = url.searchParams.get("undo") ?? "";
      // NO UNDO OVER A NEWER SET (the review, 2026-10-09): a load left in
      // history offered Undo after another set had gone on, and it put back
      // the set from before the first, over the second. Offered only while
      // the loaded set is still on; the POST checks again.
      const loadedDj = /^ok:([a-z0-9-]{1,64})$/.exec(url.searchParams.get("put") ?? "")?.[1] ?? null;
      const undoKey = SNAP_KEY.test(undoParam) && (!loadedDj || loadedDj === currentSlug) ? undoParam : null;
      if (putLine) flash = { lines: [putLine] };

      // The room the 303 names, validated against the allowlist. Read once for
      // the whole page, because the flash line and the picker below have to
      // reach the same answer — two independent reads of one query parameter is
      // how a message and a form field start disagreeing about the last press.
      const roomDevices = parseRoomDevices(env);
      const attempted = roomDevices
        .find((d) => d === (url.searchParams.get("on") ?? "")) ?? null;

      const played = url.searchParams.get("played");
      if (played) {
        const lines = [];
        // `ok` says nothing: the circle shows a pause and the line under it
        // scrolls what is on. The outcomes that need words keep them.
        if (played === "stuck") {
          lines.push(`Spotify accepted it, but ${dj.name} is not playing${
            attempted ? ` on ${attempted}` : ""} — the speaker may be asleep or on another ` +
            "input. Press play on the device once, or try again.");
        } else if (played === "sent") {
          lines.push(`Spotify accepted the request to start ${dj.name}${
            attempted ? ` on ${attempted}` : ""}, but the check afterwards failed — it may ` +
            "well be playing. Listen, or reload this page in a moment.");
        } else if (played === "asleep" && attempted && shutWords(attempted, speakerKind(env, attempted))) {
          lines.push(shutWords(attempted, speakerKind(env, attempted)));
        } else if (played === "asleep") {
          lines.push(`${attempted || "That speaker"} is not in Spotify's device list ` +
            "right now, so nothing could be sent to it — it is most likely " +
            "asleep. Play anything on it for a moment (the WiiM app, or the " +
            "Spotify app) and press Play again. Nothing was changed.");
        } else if (played === "failed") {
          // Not "nothing was changed": shuffle and repeat are cleared before
          // the play request, so a refused play can still have altered those.
          lines.push(`Could not start ${dj.name} — Spotify refused the play ` +
            "request, so the speaker is playing whatever it was before.");
        }
        for (const wc of String(url.searchParams.get("w") ?? "").split(",")) {
          if (wc === "shuffle") lines.push("Shuffle is on and would not turn off — the set will play in a random order.");
          if (wc === "repeat") lines.push("Repeat-one is on and would not turn off — it will pin the first track.");
        }
        // Appended, not assigned: a load and a play can both be in the URL, and
        // the load is the half that changed the button.
        if (lines.length) flash = { lines: [...(flash?.lines ?? []), ...lines] };
      }
      const pausedLine = PAUSED_WORDS[url.searchParams.get("paused")];
      if (pausedLine) flash = { lines: [...(flash?.lines ?? []), pausedLine] };

      // Which speaker the picker opens on: after a play that did not reach
      // its speaker, that speaker, so the retry the flash asks for goes where
      // the message is about; else the one speaker (MC-28, pickFor), which
      // the bar keeps current with the helper's readings.
      const openOn = attempted ?? pickFor(env, request, playing?.pending ? { unknown: true } : playing, (await helperView(env)).lan)?.name ?? speakerFor(request, env);

      // The open request, if any. The ledger is the authority on state; the
      // KV record carries the words. Either being unreachable degrades to a
      // page without the card — absent beats wrong, same as the shelf.
      let openRequest = null;
      // The guest the newest ask is bound for, for the "Request sent" line.
      let boundGuest = null;
      if (env.STATION) {
        let row = null;
        try {
          const led = await ledgerP;
          // The NEWEST request only. A dismissed newest row silences the
          // card entirely — reaching past it would resurrect an older story
          // as "Your request" seconds after the page said it was cleared.
          const newest = led?.rows?.[0] ?? null;
          row = newest && newest.state !== "dismissed" ? newest : null;
        } catch { /* the ledger being down leaves the page without the card */ }
        if (row) {
          boundGuest = row.destination ? guestForPlaylistId(env, row.destination) : null;
          // The record read fails SEPARATELY: an outstanding row with an
          // unreadable record must still show a card, or the composer appears
          // over a slot the ledger will refuse — a form that can only bounce.
          let rec = null;
          try { rec = await getRequestRecord(env, row.id); } catch { /* plain card */ }
          const common = { id: row.id,
            asked: rec?.mood ?? null, lengthMin: rec?.length ?? null,
            // Every state carries it, not just Ready: the card should say what
            // was asked for from the moment it was asked, and an unreadable
            // record renders a plain card rather than a false negative.
            keep: rec?.keep === true,
            // "Play when ready", or an ask by voice (2026-11-15, the owner:
            // the card said "nothing will play until someone presses Play"
            // over an ask that starts by itself): the speaker it starts on,
            // while it still may (asks.js asksToStart), and one of ours.
            ...(asksToStart(rec) && parseRoomDevices(env).includes(String(rec.device)) ? { startsOn: String(rec.device) } : {}),
            // A writer's kept set's notes, as the form chose (2026-10-18).
            ...(rec?.keep === true && rec.notes ? { notes: rec.notes } : {}),
            // Whether that answer is real. `keep: false` off an unreadable
            // record is an outage wearing a decision, and the page treats the
            // two differently: a known "no" lets a settled ready request go
            // quiet, an unknown keeps its card showing.
            keepUnknown: !rec,
            // Kept and then taken off the shelf: kept_at settled, no slug.
            // Without this the card falls back to the pending line and
            // promises a shelf entry the ledger now refuses to make — the
            // page contradicting the deletion the person just performed.
            keptRemoved: !!(row.kept_at && !row.kept_slug && !row.unrecorded),
            // Settled with no page because no tracklist was ever recorded for
            // the set. It leaves the same marks as a deletion and it is not
            // one — nobody took anything off the shelf, and telling a person
            // they did is a page inventing an act they never performed.
            keptUnrecorded: !!row.unrecorded,
            // Linked only once the keep is COMMITTED. A reservation on its own
            // means a page may or may not have been written yet, and a link to
            // a URL that 404s is worse than no link.
            kept: null };
          if (row.kept_at && row.kept_slug) {
            const keptRec = (await djSummariesP.catch(() => []))
              .find((s) => s.id === row.kept_slug);
            common.kept = {
              href: `${base}/programs/${row.kept_slug}?from=${encodeURIComponent(slugKey)}`,
              slug: row.kept_slug,
              title: keptRec?.title ?? null,
              // Posts to the SHELF's own endpoint, with a return field
              // naming a DJ and never a path — the same shape as the Put
              // on button control, and for the same reason: one
              // implementation of a destructive act, in one place.
              //
              // Offered for every kept page since 2026-09-13, written ones
              // too (the owner). An unreadable listing still gets no control:
              // a delete aimed at a page nobody could read is a guess.
              remove: keptRec
                ? { action: `/notes/${key}/unkeep`, return: slugKey } : null,
            };
          }
          const exit = (kind) => ({
            action: `${base}/${slugKey}/request/${kind}`, id: row.id });

          if (row.state === "pending" || row.state === "claimed") {
            // Three honest sentences. A LIVE lease is being worked; a lapsed
            // lease before any write means the set was truly not made yet; a
            // lapsed lease AFTER mark-write means the write may have landed —
            // "not made yet" would contradict the ledger's own point of no
            // return, so that card says it is being sorted out instead.
            const leaseAlive = (row.lease_until ?? 0) > Date.now();
            const ageMin = (Date.now() - (row.created_at ?? Date.now())) / 60000;
            // Five honest sentences (2026-09-06). A LIVE lease is being
            // worked. A lapsed lease before any write is a claim that DIED —
            // "retrying", because the sweep will, and the page rings the
            // doorbell again below; it used to read as plain pending, and the
            // owner watched "usually ready in five to fifteen minutes" for
            // half an hour and took the thing for broken. A lapsed lease
            // after mark-write may have landed: "checking". And a request
            // nobody has picked up in fifteen minutes stops promising
            // fifteen minutes: "slow".
            // "slow" is a comparison against an expectation, and the only
            // thing that creates one is a Claude wired to answer. With
            // autofulfillment off nothing was ever coming in fifteen minutes,
            // so an old request is not slow — it is simply still on the list,
            // and saying otherwise invents a fault out of a house working as
            // configured.
            const auto = env.AUTOFULFILL_ENABLED === "true";
            const plain = row.state !== "claimed"
              ? (auto && ageMin >= 15 ? "slow" : "pending")
              : leaseAlive ? "claimed"
              : row.write_started ? "checking" : "retrying";
            // WAITING ON A GUEST (MC-18 stage 4): the ledger's own list says
            // so — another request is writing the guest this one is bound for.
            const waitGuest = row.waiting_for && ["pending", "slow", "retrying"].includes(plain)
              ? guestForPlaylistId(env, row.destination) : null;
            const state = waitGuest ? "waiting" : plain;
            // SPOTIFY'S BLOCK IS ONLY A SPOTIFY ASK'S (the owner, 2026-10-31: a
            // Sessions set asked for on Tidal "cannot be written", a minute
            // before it landed). The ask's service, as fulfill_request reads
            // it, not this page's, which is where the DJ lives.
            const askThrottle = askService(env, dj, rec) === "spotify" ? (throttle ?? spotifyNote) : null;
            // The self-refresh yields to anything on the page a reload would
            // take away: a retry's ?on= room (asleep/stuck/failed) or the
            // undo form's snapshot key.
            const played = url.searchParams.get("played");
            const holding = ["asleep", "stuck", "failed"].includes(played)
              || !!url.searchParams.get("put") || !!url.searchParams.get("undo");
            openRequest = { state, ...common,
              // A page that re-reads itself every minute is worth its KV reads
              // only while something might change underneath it. With no
              // Claude wired up, a pending request changes when a PERSON acts,
              // which no amount of polling will hurry — and a page left open
              // on it would spend the day's free-tier writes on nothing. A
              // claim in flight still resolves on its own, so that keeps it.
              // "claimed" is the only state with a LIVE lease — somebody or
              // something is working it and it will resolve without a person.
              // retrying and checking resolve only when a person acts, so
              // polling them in a manual house is a page spending the day's
              // free-tier writes on nothing (Codex).
              refresh: !holding && (auto || state === "claimed"),
              // Said on the row while it stands: the set is not being made
              // because Spotify will not take the write, and for how long.
              throttledMinutes: askThrottle ? minutesLeft(askThrottle) : null,
              // Withdrawal is for a request nobody is working: never picked
              // up, or picked up by a claim that died before writing — the
              // ledger dismisses both. A live claim would be refused, so the
              // page does not offer what cannot happen.
              dismiss: ["pending", "slow", "retrying", "waiting"].includes(state) ? exit("dismiss") : null,
              waitingOn: waitGuest ? guestLabel(waitGuest.catalog) : null };
            // RING AGAIN. The curator that answers requests wakes on the
            // house's ring, and its hourly sweep is the only other wake — so a claim that died, or a ring that was missed, meant
            // up to an hour of "pending" with somebody watching. While
            // somebody IS watching (this page refreshes itself), the page
            // rings again: for a dead claim at once, for an unpicked request
            // after twenty minutes; at most every ten minutes and three times
            // per request, stamped on the record so it cannot loop. Behind
            // the response like the first ring. Best-effort, like the first.
            // Twenty, not three, since 2026-10-15: a request is claimed only
            // at fulfill_request, and a writer's run now reads Wikipedia for
            // ten minutes or more first, so at three the page woke a second
            // run that curated the same request in parallel.
            if (env.AUTOFULFILL_ENABLED === "true" && rec && !askThrottle && state !== "waiting"
                && (state === "retrying" || (state !== "claimed" && ageMin >= 20))) {
              const nudges = Array.isArray(rec.nudges) ? rec.nudges : [];
              const last = nudges.length ? Date.parse(nudges[nudges.length - 1]) : 0;
              if (nudges.length < 3 && Date.now() - last > 10 * 60 * 1000) {
                const stamped = { ...rec, nudges: [...nudges, new Date().toISOString()] };
                const ring = (async () => {
                  try {
                    // Stamp FIRST, so two refreshes a second apart cannot
                    // both ring; a ring that then fails costs one of three.
                    await putRequestRecord(env, stamped);
                    await emitRequestEvent(env, row.id, `.${nudges.length + 1}`);
                  } catch { /* the sweep is the backstop, as ever */ }
                })();
                if (ctx?.waitUntil) ctx.waitUntil(ring); else await ring;
              }
            }
          } else if (row.state === "ready") {
            // Ready that cannot lie. The claim is only made while THREE
            // things hold: the playlist's recorded ask still names this
            // request (else it was superseded by a later write), the live
            // read is whole (else nothing can be claimed), and the live
            // sequence fingerprint still matches the fulfilled one (else an
            // append or hand-edit changed what plays).
            let state;
            // The FINGERPRINT leads. A whole live read whose sequence still
            // equals the fulfilled one IS this request's set — Ready stands
            // even if the ask pointer was lost (its write is best-effort at
            // fulfilment). Only a MISMATCH consults the pointer: named this
            // request, the set drifted (changed); pointer absent, something
            // else took the button (superseded); pointer unreadable, nothing
            // can be told apart and the card says so — an outage is never
            // dressed as a fact. A read with holes, truncation, or an error
            // refuses to claim anything the same way.
            // AGAINST THE PLAYLIST THE SET WAS WRITTEN TO (2026-09-11). A
            // benched DJ holds a crate per service and this page reads the
            // primary; a request fulfilled into the OTHER crate compared
            // against the primary's tracks never matched, read as
            // "superseded", and vanished from the page — found live on three
            // of Youp's Tidal sets. When the row names the other crate, the
            // other crate's list and its own ask pointer are what count.
            const onOther = !!second?.pid && row.playlist_id === second.pid;
            // ON A GUEST (MC-18 stage 4): judged against the playlist the row
            // was written to, as ever, and a mismatch asks the guest's own
            // record instead of the ask pointer — this request on it is a set
            // that changed, anything else took the guest. A guest this page
            // did not read (another set is on it) is judged by the record.
            const rowGuest = guestForPlaylistId(env, row.playlist_id);
            const guestRow = rowGuest?.live ? (holders[rowGuest.catalog] ?? null) : null;
            const readHere = onOther || (!!pid && row.playlist_id === pid);
            let whole, live, ask, askFailed;
            if (onOther) {
              live = second.liveUris;
              whole = Array.isArray(live) && live.length > 0 &&
                second.count <= live.length && live.every((u) => u);
              const a = await programsKV(env).get(`ask:${second.pid}`, { type: "json" })
                .then((r) => ({ rec: r })).catch(() => ({ failed: true }));
              ask = a.rec ?? null; askFailed = !!a.failed;
            } else {
              live = liveUris;
              whole = (!problem || problem.kind === "empty") &&
                tile && tile.count <= tracks.length &&
                Array.isArray(liveUris) && liveUris.every((u) => u);
              ask = askRec; askFailed = askReadFailed;
            }
            let taken = null;
            if (guestRow) {
              const mine = guestRow.on?.ref === `request ${row.id}`;
              if (!readHere) state = guestRow.failed || !guestRow.on || mine ? "unverified" : "superseded";
              else if (!whole) state = "unverified";
              else {
                const liveFp = await fingerprintUris(live);
                state = liveFp === row.fingerprint ? "ready"
                  : guestRow.failed ? "unverified" : mine ? "changed" : "superseded";
              }
              if (state === "superseded") {
                // Who took it, and when, for the one quiet line.
                const by = guestRow.on;
                const byDj = by?.dj ? (house(env).djs[by.dj] ?? null) : null;
                taken = { label: guestLabel(rowGuest.catalog),
                  by: byDj ? (byDj.key === dj.key ? "same" : byDj.name) : by?.ref === "talk" ? "talk" : null,
                  at: atWords(houseClockWords(env, by?.at)) };
              }
            } else if (!whole) state = "unverified";
            else {
              const liveFp = await fingerprintUris(live);
              if (liveFp === row.fingerprint) state = "ready";
              else if (askFailed) state = "unverified";
              else if (ask?.requestId === row.id) state = "changed";
              else state = "superseded";
            }
            openRequest = { state, ...common, taken,
              tracks: row.track_count ?? null,
              runtime: row.runtime_ms ? clock(row.runtime_ms) : null };
          } else if (row.state === "needs-attention") {
            openRequest = { state: "attention", ...common,
              acknowledge: exit("ack") };
          } else if (row.state === "declined") {
            const sKey = row.suggested_dj && house(env).djs[row.suggested_dj]
              ? row.suggested_dj : null;
            const sDj = sKey ? house(env).djs[sKey] : null;
            openRequest = { state: "declined", ...common,
              djName: dj.name,
              reason: row.decline_reason ?? null,
              // News for as long as the line on Loaded, then the row's alone.
              justPassed: Date.now() - (row.updated_at ?? row.created_at ?? 0) < GUEST_ASK_WINDOW_MS,
              suggested: sDj
                ? { name: sDj.name, href: `${base}/${sKey}`,
                    // The same ask, to the DJ it suits, in one press (2026-09-14):
                    // the words as they were asked, posted to that DJ's own form,
                    // which checks them again. Only where that form would take it.
                    again: rec?.mood && env.REQUESTS_ENABLED === "true" && !sDj.archiveOnly && reachableDj(env, sDj)
                      ? { action: `${base}/${sKey}/request`, mood: rec.mood, length: rec.length ?? null,
                          avoid: rec.avoid ?? null, keep: rec.keep === true, service: rec.service ?? null }
                      : null }
                : null };
          }
        }
      }

      // The composer exists while the switch is on and nothing is in
      // flight: settled outcomes (ready, declined, attention) sit beside
      // the form — a finished story never blocks the next ask.
      const composerOn = env.REQUESTS_ENABLED === "true" && reachableDj(env, dj) &&
        !["pending", "slow", "claimed", "checking", "retrying", "waiting"].includes(openRequest?.state);

      // The submit outcome, back from the 303. Codes only, same reasoning as
      // ?played= — the URL is editable, so every printed word is composed
      // here and the visitor's text never rides in a query string.
      const ask = url.searchParams.get("ask");
      if (ask) {
        // "Play when ready" was ticked: a speaker of this house's, or nothing.
        const askStartsOn = parseRoomDevices(env).find((d) => d === url.searchParams.get("on")) ?? null;
        const ASK_LINES = {
          // Named: who was asked, and the preset the set lands on (the owner,
          // 2026-09-13: "I can't tell which DJ or if it succeeded").
          sent: `Request sent to ${dj.name}.${boundGuest
            ? ` When it is ready it goes on preset ${boundGuest.btn} (${
              boundGuest.name ?? guestLabel(boundGuest.catalog)}), replacing the set there.` : ""} ` +
            (env.AUTOFULFILL_ENABLED === "true"
              ? `It is usually ready in a few minutes — this page checks on its own.${askStartsOn
                ? ` It starts on the ${askStartsOn} by itself when it lands, unless something else was started in the meantime.` : ""}`
              // The row learned this on 2026-09-07 and the flash did not, so the
              // most visible moment of the whole flow — the instant after Send —
              // still promised minutes nobody was counting (Codex).
              : "It is on their list; somebody has to ask Claude for it before it is made."),
          already: "That exact ask is already in — it was not sent twice.",
          busy: `${dj.name} already has one request open. One at a time; ` +
            "when it lands, ask again.",
          full: "The household has three requests waiting already — the cap. " +
            "Let one land first.",
          blank: "The request needs a mood or an occasion — the box came " +
            "through empty, so nothing was sent.",
          unavailable: "The request could not be recorded just now, so " +
            "nothing was sent. Try again in a moment.",
          // No preset of their own and no live requests preset for the
          // service (stage 6: the crates that caught this are gone).
          nowhere: `${dj.name} has no preset, and the requests preset for that service is not ` +
            "live, so a set would have nowhere to go. Nothing was sent.",
          dismissed: "The request was withdrawn. Nothing else changed.",
          acked: "Noted — the card is cleared. What is on the button is " +
            "what plays; any write that did happen took a backup first.",
          working: "Claude has already started on that request — it cannot " +
            "be withdrawn mid-flight. It will land as ready or as a card " +
            "that says what happened.",
          gone: "That request has already moved on — this page shows where " +
            "it stands now.",
          exitfail: "That could not be done just now — nothing changed. " +
            "Try again in a moment.",
        };
        if (ASK_LINES[ask]) {
          flash = { lines: [...(flash?.lines ?? []), ASK_LINES[ask]] };
        }
      }

      // AN ENDLESS DJ (MC-22 stage 4, MC-23): what their preset is doing and
      // the taps, from the ledger — no Spotify call — and the tap's outcome.
      // AND ANY DJ CAN TAKE ONE (MC-24): the slots, who is on each, and what
      // waits, so the page can offer "Put on preset N".
      let endless = null;
      let presetsOffer = null;
      const endlessCfg = parseEndless(env);
      let doc = null;
      if (endlessCfg?.mode === "live" && env.STATION && !dj.archiveOnly && dj.endless !== false) {
        try { doc = await endlessLoad(env); } catch { doc = null; }
      }
      const slotsNow = doc ? endlessSlots(env, endlessCfg, doc) : [];
      const endlessP = slotsNow.find((x) => x.dj === slugKey) ?? null;
      const waitsFor = slotsNow.find((x) => x.queued === slugKey) ?? null;
      // WAITING FOR A CURATOR (MC-40): nothing here can make a set, so the
      // page offers no swap, no new house DJ and no endless turn; a DJ
      // preset is made on the setup page, with its starter hour.
      const houseWaits = waiting(env);
      if (doc && !houseWaits) {
        presetsOffer = { action: `${base}/${slugKey}/endless`, mine: endlessP?.button ?? null,
          waits: waitsFor ? waitsFor.button : null,
          slots: slotsNow.map((x) => ({ btn: x.button, name: x.name, dj: x.dj, queued: x.queued ? (findDj(env, x.queued)?.name ?? x.queued) : null })) };
        // ON A NEW PRESET (2026-10-18): while the house has fewer than four
        // house DJs, and for a DJ who plays with no words. The numbers it
        // cannot take are named, as the keys are on the rules page.
        const room = !endlessP && !waitsFor && !dj.needsWords ? houseDjRoom(env, endlessCfg) : null;
        if (room) {
          const h = house(env);
          const lane = endlessCfg.presets.find((x) => x.lane) ?? null;
          const named = new Map([
            ...h.buttons.filter((b) => b.guest).map((b) => [b.btn, "Requests"]),
            ...(h.archive ? [[h.archive.btn, "Archive"]] : []),
            ...(h.fixed ?? []).map((b) => [b.btn, b.label]),
            ...slotsNow.map((x) => [x.button, x.name]),
            ...(lane ? [[lane.button, "Guest DJ"]] : []),
          ]);
          presetsOffer.fresh = { ...room, lane: lane?.button ?? null, runs: endlessCfg.dailyRuns,
            taken: [...named].filter(([n]) => n >= 1 && n <= 12).map(([n, name]) => ({ n, name })) };
        }
      }
      // PLAY ENDLESS (MC-27 stage 2): for a DJ with no fixed endless preset,
      // the way into the lane — and whether the lane is theirs now.
      const laneCfg = endlessCfg?.presets.find((x) => x.lane) ?? null;
      // The lane while it is theirs (stage 4): their endless block, as on 4,
      // 5, 8 or 9, and no header pill beside it.
      const laneMine = doc && laneCfg && !endlessP && doc.lane?.dj === slugKey
        ? { ...laneCfg, dj: slugKey, name: dj.name, queued: null } : null;
      // OPTIONAL WORDS (2026-10-13, with the merges): a DJ with a
      // `wordsHint` (Vibe, Soul; Hip Hop until 2026-10-15) gets the box too, not required,
      // and keeps it while the guest DJ is theirs, so "the North" can follow
      // "the South". Everyone else's page stays a bare Play endless.
      const laneOffer = doc && laneCfg && !endlessP && (!laneMine || dj.needsWords || dj.wordsHint) ? { action: `${base}/${slugKey}/endless`, button: laneCfg.button,
        mine: !!laneMine, playing: false, ...(dj.needsWords ? { needs: dj.needsWords, words: laneMine ? doc.lane?.words ?? null : null }
          : dj.wordsHint ? { hint: dj.wordsHint, words: laneMine ? doc.lane?.words ?? null : null } : {}) } : null;
      const endlessMine = endlessP ?? laneMine;
      if (endlessMine && doc) {
        const endlessP = endlessMine;
        const sess = doc.sessions?.[String(endlessP.button)] ?? null;
        const jobs = Object.values(doc.jobs ?? {}).filter((j) => j?.btn === endlessP.button && !j.done);
        // A Start fresh still new enough to start on its speaker (startsOn);
        // an older one is only a set for the next press.
        const fresh = jobs.find((j) => startsOn(j));
        const bar = sess ? await endlessBar(env, endlessP.button, null, doc).catch(() => null) : null;
        const rooms = parseRoomDevices(env);
        // PLAYING IS THE PLAYER'S WORD (the owner, 2026-09-24: Hank played on 5
        // and the page said "Not playing"). The watch looks every half hour
        // while idle, so a press is not a session for up to thirty minutes;
        // the page read the player anyway, and that answer is the truth. The
        // ledger's session stands in only when the player could not be read.
        const heard = !playing?.unknown;
        const onEndless = heard ? playing?.pid === endlessP.playlist : !!sess && !fresh;
        // A fresh set that landed and could not start, while nothing else
        // has happened since: the page says so and offers Play it now.
        const ns = !fresh && !onEndless ? await readNoStart(env, endlessP.button) : null;
        endless = { btn: endlessP.button, hours: endlessP.hours, action: `${base}/${slugKey}/endless`,
          ...(houseWaits ? { waits: true } : {}),
          ...(ns?.device ? { nostart: { device: ns.device, asleep: !!ns.asleep, kind: speakerKind(env, ns.device) } } : {}),
          playing: onEndless && !fresh, until: bar?.until ?? null, last: !!bar?.last,
          now: onEndless && heard && playing ? { track: playing.track ?? null, artists: playing.artists || null, device: playing.device ?? null } : null,
          making: fresh ? (fresh.device || true) : jobs.some((j) => j.kind === "fresh") ? "new" : false,
          steering: jobs.some((j) => j.kind === "steer"),
          list: listLink(endlessP.playlist), devices: rooms,
          // A house DJ's page has no tracklist to carry the block's line.
          ...(spotifyNote && problem?.kind !== "throttled" ? { blocked: waitWords(minutesLeft(spotifyNote)) } : {}),
          leaving: endlessP.queued ? (findDj(env, endlessP.queued)?.name ?? endlessP.queued) : null,
          // The day's runs used up (the owner, 2026-09-23: say so when it is).
          spent: doc.day === houseDay(env, Date.now()) && (doc.runs ?? 0) >= endlessCfg.dailyRuns
            ? endlessCfg.dailyRuns : 0,
          device: pickFor(env, request, playing?.pending ? { unknown: true } : playing, (await helperView(env)).lan)?.name ?? speakerFor(request, env),
          ...(endlessP.lane ? { lane: true, from: doc.lane?.program?.title ?? null, words: doc.lane?.words ?? null,
            // Nearby, One Tap (2026-10-24): only for the words it was kept for.
            ...(doc.lane?.nearby?.list?.length && doc.lane.nearby.words === doc.lane.words ? { nearby: doc.lane.nearby } : {}) } : {}) };
        // A NEW PRESET STILL TO SAVE, AND GIVING IT UP (2026-10-18): the steps
        // stay until someone says it is saved on every WiiM (the house cannot
        // see a WiiM without the helper); giving up is for a house DJ preset
        // the setup page made.
        if (!endlessP.lane) {
          const owe = await programsKV(env).get(toSaveKey(endlessP.button), { type: "json" }).catch(() => null);
          if (owe) endless.toSave = { name: endlessP.name, list: listLink(endlessP.playlist) };
          if (endlessOnPage(env) && endlessCfg.presets.some((x) => !x.lane && x.button === endlessP.button)) endless.giveUp = true;
        }
      }
      // AT A GLANCE went from the DJ's page on 2026-10-24 (the owner: it showed
      // a tuned DJ's old settings); the Tuning row says what they are set to.
      const said = url.searchParams.get("endless");
      let laneAsk = null;
      if (said && endlessCfg) {
        const on = parseRoomDevices(env).find((r) => r === url.searchParams.get("on")) ?? null;
        const n = Number(url.searchParams.get("n")) || null;
        const other = findDj(env, String(url.searchParams.get("was") ?? ""))?.name ?? null;
        const sw = Number(url.searchParams.get("sw")) || null;
        const btnNow = endlessP?.button ?? n;
        const cap = `Today's ${endlessCfg.dailyRuns} DJ runs are used up. Try again tomorrow.`;
        const askedW = String(url.searchParams.get("w") ?? "").replace(/\s+/g, " ").trim().slice(0, 120) || null;
        // Spotify took the start and the read-back failed: Loaded's words for it.
        const sentWords = `Spotify accepted the request to start ${dj.name}${on ? ` on the ${on}` : ""}, but the check ` +
          "afterwards failed: it may well be playing. Listen, or reload this page in a moment.";
        const ENDLESS_LINES = {
          "fresh-asked": `A fresh set of ${dj.name} is being made. It starts${on ? ` on the ${on}` : ""} in a few minutes.`,
          "start-ok": `${dj.name} is playing on the ${on ?? "speaker"}.`,
          "start-sent": sentWords,
          "lane-sent": sentWords,
          "start-stuck": `Spotify took it, but the ${on ?? "speaker"} is not playing it. Tap Play it now again.`,
          "start-empty": `Nothing is on preset ${btnNow ?? ""} yet, so there is nothing to play. Tap Start fresh for ${dj.name}'s first set: ` +
            "a new one-hour opening, about four minutes, using one of today's DJ runs.",
          "start-asleep": shutWords(on, speakerKind(env, on), "tap Play it now again")
            ?? `The ${on ?? "speaker"} still did not answer: it is asleep. Wake it and tap Play it now again. Nothing was changed.`,
          "more-asked": `${dj.name} is making more like this. It takes over after the song that is playing, in a few minutes.`,
          "change-asked": `${dj.name} is changing it up. It takes over after the song that is playing, in a few minutes.`,
          "more-not-playing": `${dj.name} isn't playing right now. Press ${btnNow} on the remote first.`,
          "change-not-playing": `${dj.name} isn't playing right now. Press ${btnNow} on the remote first.`,
          "steer-asked": `${dj.name} is turning${askedW ? ` toward “${askedW}”` : ""}. It takes over after the song that is playing, in a few minutes.`,
          "steer-not-playing": `${dj.name} isn't playing right now. Press ${btnNow} on the remote first.`,
          "steer-needs-words": `Say which way first, in a few words: “more upbeat”, “no ballads”.`,
          "fresh-day-cap": cap, "more-day-cap": cap, "change-day-cap": cap, "steer-day-cap": cap,
          // A house whose DJ presets wait for a curator (MC-40).
          ...Object.fromEntries(["fresh", "more", "change", "steer", "put", "new", "lane"].map((w) => [`${w}-no-curator`, noCuratorWords(dj.name)])),
          "put-done": `${dj.name} is on preset ${n} now${other ? `, instead of ${other}` : ""}.${sw && other ? ` ${other} moved to preset ${sw}.` : ""} ` +
            `A fresh set is being made: press ${n} in a few minutes. Then save preset ${n} again on each speaker so the remote says ${dj.name} — the Speakers tab shows how.`,
          "put-done-nofresh": `${dj.name} is on preset ${n} now, but today's ${endlessCfg.dailyRuns} DJ runs are used up: ` +
            `the first set comes after midnight, and until then ${n} plays the last one.`,
          "put-queued": `Preset ${n} is playing now. ${dj.name} takes over when it stops.`,
          "new-done": `${dj.name} is the house DJ on preset ${n} now. The first set is being made, a few minutes${on ? `, and starts on the ${on}` : ""}; then save preset ${n} once on each WiiM, as below.`,
          "new-done-nofresh": `${dj.name} is the house DJ on preset ${n} now, but today's ${endlessCfg.dailyRuns} endless runs are used up: the first set comes after midnight. Save preset ${n} once it has songs.`,
          "new-done-later": `${dj.name} is the house DJ on preset ${n} now. Tap Start fresh for the first set, then save preset ${n} once on each WiiM.`,
          "new-full": `This house has ${MAX_HOUSE_DJS} house DJs, the most it holds. Put ${dj.name} in one's place instead.`,
          "new-taken": `Preset ${n ?? ""} is taken. Pick a free number.`,
          "new-mine": `${dj.name} is a house DJ already.`,
          "new-not-here": "A new house DJ preset cannot be made here.",
          "new-spotify": "Spotify would not make the playlist just now. Nothing was changed; try again in a minute.",
          "new-failed": "That could not be done just now. Nothing was changed; try again in a moment.",
          "giveup-done": `${dj.name} gave up preset ${n}. Your WiiMs keep playing the last set on ${n} until you save something else there; nothing tops it up any more.`,
          "giveup-not-here": `${dj.name} has no preset here to give up.`,
          "giveup-failed": "That could not be done just now. Nothing was changed; try again in a moment.",
          "saved-ok": `Noted. Press ${btnNow} on any WiiM and ${dj.name} plays.`,
          "put-already": `${dj.name} is on preset ${n} already.`,
          "lane-next": `${dj.name} takes over as the guest DJ after the song that is playing${other ? `; ${other}'s unplayed songs stay free for next time` : ""}.`,
          "lane-started": `${dj.name} is the guest DJ on the ${on ?? "speaker"}, starting from their newest program on the Shelf. New songs follow as it runs low.`,
          "lane-carry-on": `${dj.name} carries on as the guest DJ on the ${on ?? "speaker"}, where the set stopped.`,
          "lane-own-preset": `${dj.name} is playing their own endless preset ${n ?? ""} on the ${on ?? "speaker"}.`,
          "lane-already": `${dj.name} is already playing as the guest DJ.`,
          "lane-making": `${dj.name} is making ${askedW ? `a set of ${askedW}` : "an opening set"}, about four minutes. It starts on the ${on ?? "speaker"} the moment it lands; you can leave this page.`,
          "lane-needs-words": `Tell ${dj.name} ${dj.needsWords ? `which ${String(dj.needsWords).replace(/^an? /, "")}` : "what to play"} first, in the box by Play endless.`,
          "lane-day-cap": cap,
          "lane-moved": "Someone picked another guest DJ at the same moment. Nothing was changed; try again.",
          "lane-stuck": `Spotify took it, but the ${on ?? "speaker"} is not playing it. Tap Play endless again.`,
          "lane-asleep": shutWords(on, speakerKind(env, on), "tap Play endless again")
            ?? `The ${on ?? "speaker"} did not answer: it is asleep. Wake it and tap Play endless again.`,
          "lane-start-failed": `${dj.name} is ready on preset ${n ?? ""}, but Spotify did not start it on the ${on ?? "speaker"}. ` +
            `Press ${n ?? "the preset"} on the remote, or tap Play endless again.`,
          "lane-no-endless": `${dj.name} plays asked-for sets only, never endless. Ask for a set below.`,
          "put-no-endless": `${dj.name} plays asked-for sets only, never on an endless preset.`,
          "put-in-lane": `${dj.name} is playing as the guest DJ right now. Stop it first, then make ${dj.name} a house DJ on ${n}.`,
        };
        const line = ENDLESS_LINES[said] ?? "That didn't go through. Nothing changed; try again in a moment.";
        // Its first set is the thing to tap: Start fresh in Play's place.
        if (said === "start-empty" && endless) endless.empty = true;
        // "Being made" only while it is (the owner, 2026-09-24: Sunny was
        // playing and the flash still said so). Once the job is done the
        // section below says what happened, so the line goes.
        const stale = (said === "fresh-asked" && !endless?.making)
          || ((said === "more-asked" || said === "change-asked" || said === "steer-asked") && !endless?.steering);
        // THE LANE IS SOMEBODY ELSE'S (MC-27 stage 3): not a line but a choice.
        if (said === "lane-busy") {
          const cur = findDj(env, String(url.searchParams.get("cur") ?? ""));
          const at = parseRoomDevices(env).find((r) => r === url.searchParams.get("at")) ?? null;
          laneAsk = cur ? { current: cur.name, on: at, device: on, action: `${base}/${slugKey}/endless`, words: askedW } : null;
        } else if (!stale) flash = { lines: [...(flash?.lines ?? []), line] };
      }
      // A key the home helper pressed from here (MC-25): words only when it
      // did not work.
      const hkWords = helperKeyWords(helperKeyFlash(env, url));
      if (hkWords) flash = { lines: [...(flash?.lines ?? []), hkWords] };

      // TUNE (MC-32 2b): the DJ's dials where they stand, Apply while this
      // DJ is the one playing (their preset, the guest DJ, their set on the
      // requests preset) and Save otherwise, with the day's runs left. Only
      // where the house keeps settings, which the dials live in.
      const tuneHere = env.HOUSE && !dj.archiveOnly && dialsOf(slugKey).length ? (() => {
        const said = url.searchParams.get("tune");
        const runsLeft = endlessCfg ? (doc?.day === houseDay(env, Date.now())
          ? Math.max(0, endlessCfg.dailyRuns - (doc.runs ?? 0)) : endlessCfg.dailyRuns) : 0;
        return { action: `${base}/${slugKey}/tune`, name: dj.name, field: dj.colour?.field ?? null,
          mode: endless?.playing || onThisButton ? "apply" : "save", runsLeft,
          dials: tuneDials(env, slugKey), summary: tuningSummary(env, slugKey) || null,
          open: said === "open", said: said && said !== "open" ? said : null };
      })() : null;
      return roomPage(renderDjRoom({
        base, notesHref: `/notes/${key}?dj=${encodeURIComponent(slugKey)}`,
        ...(await tabState(env)), quiet: await curatorQuiet(), tune: tuneHere,
        hkey: place?.kind === "guest" && place.catalog === "tidal" ? await helperKeyFor(env, request, place.guest.btn) : null,
        endless, presetsOffer, laneOffer, laneAsk,
        // The shelf's own delete, so a kept row here carries the fold that
        // deletes it (2026-09-11) — the same POST the global shelf makes.
        remove: { action: `/notes/${key}/unkeep` },
        // The service goes with the DJ so the page can say it: a Tidal button
        // gets "press N on the remote" where a Spotify one gets the Play form,
        // and a problem line names the service that was actually asked.
        dj: { key: slugKey, name: dj.name, btn, unit: "tracks", summary: dj.summary,
          catalog: viewCat, service: viewCat ? catalogFor(env, viewCat).label : null,
          // On a live guest (MC-18 stage 4): which, and since when; the Tidal
          // one opens in the app. On none while their sets go to the guests.
          guest: place?.kind === "guest" ? { btn: place.guest.btn, name: place.guest.name ?? null,
            label: guestLabel(place.catalog),
            since: sinceWords(houseClockWords(env, place.on?.at)),
            open: place.catalog !== "spotify" ? (serviceLink("playlist", place.pid)?.href ?? null) : null } : null,
          offGuest: !!places && !place,
          // The header is painted in the persona's own field and ink, as the
          // band on the wall is.
          colour: dj.colour ?? null },
        // The live guests by service, number and saved name, so a shelf row
        // says where its put lands (MC-18 stage 4; the name since 2026-09-13);
        // and whether any preset can still take a DJ, without which "Put on a
        // preset" goes.
        guests: places ? Object.fromEntries(Object.entries(holders).map(([c, h]) =>
          [c, { btn: h.guest.btn, name: h.guest.name ?? null }])) : null,
        placeable: djSlotsExist(env),
        tile, tracks, premise, shelf, handEdited, second,
        devices: roomDevices,
        defaultDevice: openOn,
        flash, archive: false, lastLoaded, problem,
        asks: DJ_ASKS[slugKey] ?? null,
        // The shelf's own endpoint, not a second one. Loading a programme is
        // the same write wherever it is pressed from, and a duplicate route is
        // a second place for the backup and the pointer to be got wrong.
        // WITHHELD FROM A DJ WITH NO PRESET (2026-09-07). Since a benched
        // writer can publish, a benched DJ's shelf now fills up — and Put on
        // preset would post to a route that refuses, which is a control that
        // looks like it works and does not. Their pages stay readable; the
        // press comes back when they are on the wall.
        auto: env.AUTOFULFILL_ENABLED === "true",
        // A PLAYLIST, not a preset: a benched DJ with a crate has somewhere for
        // their own programme to go, and the global notes page has offered the
        // control since step 2 while their own page withheld it (Codex).
        // Offered to every DJ on the roster (2026-09-10): a benched DJ with
        // no crate yet gets one at the press, on the set's own service.
        activate: !dj.archiveOnly ? { action: `/notes/${key}/activate` } : null,
        undo: undoKey ? { key: undoKey, action: `/notes/${key}/undo`, loaded: loadedDj } : null,
        request: openRequest,
        composer: composerOn ? { action: `${base}/${slugKey}/request`,
          // The service pills: only for a benched DJ, only in a house on both.
          // A tenant's set goes on their preset, and a house on one service
          // has nothing to choose (2026-09-10).
          services: !dj.button && houseCatalogNames(env).length > 1
            ? houseCatalogNames(env).map((c) => ({ name: c, label: catalogFor(env, c).label }))
            : null,
          // Where an asked set lands, by service: the requests preset's number
          // (the review, 2026-10-09: the form never said).
          lands: Object.fromEntries(houseCatalogNames(env).map((c) => [c, guestFor(env, c)?.btn ?? null])
            .filter(([, n]) => Number.isInteger(n))),
          // A writer's kept set: short notes or the long read (2026-10-18),
          // starting on the house's default (REQUEST_NOTES) until a phone chooses.
          // A tuned Notes dial (MC-32) is the DJ's own default: the form starts
          // on it, and the phone's last choice does not move it.
          notes: writerKindFor(env, dj) ? (tuningOf(env, slugKey).notes ?? (env.REQUEST_NOTES === "long" ? "long" : "short")) : null,
          notesTuned: !!(writerKindFor(env, dj) && tuningOf(env, slugKey).notes) } : null,
        playingHere, nowPlaying,
      }));
    }

    // The composer's target: POST only, the same key and Origin discipline as
    // the play form, and the visitor's words live in the BODY — the 303 back
    // carries a code, never text. Dark until REQUESTS_ENABLED says otherwise
    // (the kill switch; MC-07 turns it on), and dark means 404, not a hint.
    // TUNE A DJ (MC-32 2a, tasks/mc32-dj-tuning.md): the household moves a
    // DJ's dials (tuning.js), kept until moved back. POST only, with the page
    // key and the Origin rule of the endless taps. "save" keeps the dials;
    // "apply" keeps them and, while this DJ is playing (their preset, the
    // guest DJ, or their request set), turns what is queued after the playing
    // song as Change it up does: one DJ run. A "reset" field puts every dial
    // back. Saving is never refused for Spotify's quota: only the turn is.
    // Asked by fetch (the Tune panel), it answers in JSON.
    const roomTune = url.pathname.match(/^\/buttons\/([A-Za-z0-9_-]{8,128})\/([a-z0-9-]{1,40})\/tune$/);
    if (roomTune) {
      const key = env.PROGRAM_LIBRARY_KEY;
      if (!key || !sameSecret(roomTune[1], key)) return notFound();
      const slugKey = house(env).djs[roomTune[2]]?.key ?? roomTune[2];
      const who = house(env).djs[slugKey];
      // THE FORM, FOR THE BAR'S PANEL (2b): fetched when Tune is tapped there,
      // so every page can open it without carrying every DJ's dials.
      if (request.method === "GET" && url.searchParams.get("view") && who && !who.archiveOnly && dialsOf(slugKey).length && env.HOUSE) {
        const cfgV = parseEndless(env);
        let stV = null;
        try { stV = cfgV?.mode === "live" ? await endlessLoad(env) : null; } catch { stV = null; }
        const runsLeft = cfgV ? (stV?.day === houseDay(env, Date.now()) ? Math.max(0, cfgV.dailyRuns - (stV.runs ?? 0)) : cfgV.dailyRuns) : 0;
        return new Response(tuneForm({ action: `/buttons/${key}/${slugKey}/tune`, name: who.name, field: who.colour?.field ?? null,
          mode: url.searchParams.get("mode") === "save" ? "save" : "apply", runsLeft, dials: tuneDials(env, slugKey) }, { panel: true }), {
          // The room's headers (the locks review, 2026-10-25): the panel's
          // script inserts this, and opened on its own it is held to the
          // room's CSP and frames like any page.
          headers: roomHeaders });
      }
      if (request.method !== "POST") return roomRefuse(405, "This is the Tune form's target and only accepts POST.");
      const origin = request.headers.get("origin");
      if (origin && origin !== "null" && origin !== url.origin) {
        return roomRefuse(403, `This form was submitted from ${origin}, not from ${url.origin}.`);
      }
      if (!who || who.archiveOnly || !dialsOf(slugKey).length) return roomRefuse(404, "This DJ has no dials to tune.");
      let form = null;
      try { form = await request.formData(); } catch { form = null; }
      const what = String(form?.get("do") ?? "save");
      const values = form?.get("reset") ? {} : tuningFromForm(slugKey, form, env);
      let code = "saved";
      try {
        if (!env.HOUSE) throw new Error("no settings store");
        await choosePageSetting(env, TUNING_SETTING, tuningWith(env, slugKey, values));
      } catch { code = "store"; }
      const summary = tuningSummary(env, slugKey, values);
      if (code === "saved" && what === "apply") {
        const words = summary ? `New tuning from the listener: ${summary}. Follow get_dj's tuning for ${who.name}.`
          : `Back to ${who.name}'s own settings: the brief as written, no tuning.`;
        const cfg = parseEndless(env);
        let st = null;
        try { st = cfg?.mode === "live" ? await endlessLoad(env) : null; } catch { st = null; }
        const p = st ? endlessSlots(env, cfg, st).find((x) => x.dj === slugKey)
          ?? endlessPresets(env, cfg, st).find((x) => x.lane && x.dj === slugKey) ?? null : null;
        let r = p ? await endlessPageSteer(env, { button: p.button, words }) : { status: "off" };
        if (r.status === "off" || r.status === "not-playing") {
          // Their request set on the requests preset: the now panel's path.
          try {
            const t = await callTool(env, "steer_endless", { words, when: "next", replace_rest: true, dj: slugKey }, { remaining: 20 });
            r = { status: t?.status === "asked" || t?.status === "steered" ? "asked" : "failed" };
          } catch (e) {
            const m = String(e?.message ?? e);
            r = { status: /runs are used up/.test(m) ? "day-cap" : /limiting this account/.test(m) ? "throttled"
              : m.includes(NO_CURATOR) ? "no-curator"
              : /steering works while|is not the one playing|names no DJ|took over/.test(m) ? "not-playing" : "failed" };
          }
        }
        code = r.status === "asked" ? "applied" : r.status === "not-playing" || r.status === "off" ? "saved" : `saved-${r.status}`;
      }
      if (/application\/json/.test(request.headers.get("accept") ?? "")) {
        return new Response(JSON.stringify({ ok: code === "saved" || code === "applied", code, summary }), { headers: {
          "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
      }
      // From the TV's dials (MC-46): back to the TV page, which says it.
      if (form?.get("back") === "tv") {
        const rs = String(form.get("room") ?? "");
        return new Response(null, { status: 303, headers: {
          location: `/buttons/${key}/tv?tn=${encodeURIComponent(code)}${/^[a-z0-9-]{1,40}$/.test(rs) ? `&room=${rs}` : ""}`, "cache-control": "no-store" } });
      }
      return new Response(null, { status: 303, headers: {
        location: `/buttons/${key}/${slugKey}?tune=${encodeURIComponent(code)}`, "cache-control": "no-store" } });
    }

    // THE ENDLESS DJ'S TAPS (MC-22 stage 4, MC-23): Start fresh on a
    // speaker, More like this, Change it up. Each files a job for the curator
    // and goes back to the DJ's page, which says what happened.
    const roomEndless = url.pathname.match(/^\/buttons\/([A-Za-z0-9_-]{8,128})\/([a-z0-9-]{1,40})\/endless$/);
    if (roomEndless) {
      const key = env.PROGRAM_LIBRARY_KEY;
      if (!key || !sameSecret(roomEndless[1], key)) return notFound();
      // An old key (the merges, 2026-10-13: "sunny") is its DJ's key here, as
      // the ledger has it.
      roomEndless[2] = house(env).djs[roomEndless[2]]?.key ?? roomEndless[2];
      // WHILE A SET IS BEING MADE, THE PAGE ASKS HERE (2026-09-24): the
      // ledger only, no Spotify call, so the page can reload itself when the
      // set lands instead of saying "being made" over music that is playing.
      if (request.method === "GET") {
        const cfgG = parseEndless(env);
        let st = null;
        try { st = cfgG?.mode === "live" ? await endlessLoad(env) : null; } catch { st = null; }
        // The guest DJ's too (Codex's code review 8): the lane is not a slot.
        const slot = st ? endlessSlots(env, cfgG, st).find((x) => x.dj === roomEndless[2])
          ?? endlessPresets(env, cfgG, st).find((x) => x.lane && x.dj === roomEndless[2]) ?? null : null;
        const open = slot ? Object.values(st.jobs ?? {}).filter((j) => j?.btn === slot.button && !j.done) : [];
        return new Response(JSON.stringify({ ok: !!slot, making: open.some((j) => j.kind === "fresh"),
          steering: open.some((j) => j.kind === "steer") }), { headers: {
          "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
      }
      if (request.method !== "POST") return roomRefuse(405, "This is the endless DJ's form target and only accepts POST.");
      const origin = request.headers.get("origin");
      if (origin && origin !== "null" && origin !== url.origin) {
        return roomRefuse(403, `This form was submitted from ${origin}, not from ${url.origin}.`);
      }
      const slugKey = roomEndless[2];
      const cfg = parseEndless(env);
      const who = house(env).djs[slugKey];
      if (!cfg || cfg.mode !== "live" || !who || who.archiveOnly) return roomRefuse(404, "This DJ cannot go on an endless preset here.");
      // Spotify's quota, said before anything is sent, as every other Play
      // says it (the review, 2026-10-09: Play endless and Start fresh sent
      // anyway, deepening the lockout, and said "Nothing changed").
      const throttleE = await throttledUntil(env);
      if (throttleE) {
        // The bar's panel asks by fetch, and took this page for "try again"
        // while its own words for a block went unused (the deep review).
        if (/application\/json/.test(request.headers.get("accept") ?? "")) {
          return new Response(JSON.stringify({ ok: false, code: "throttled" }), { status: 503, headers: {
            "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
        }
        return roomRefuse(503,
          `Spotify is limiting this account's requests for about ${waitWords(minutesLeft(throttleE))} ` +
          "more (quota exceeded), so this site cannot start or change an endless DJ until then. " +
          "Nothing was sent. The presets on the speaker itself still work.");
      }
      let form = null;
      try { form = await request.formData(); } catch { form = null; }
      const what = String(form?.get("do") ?? "");
      let state = null;
      try { state = await endlessLoad(env); } catch { state = null; }
      const laneP = state ? endlessPresets(env, cfg, state).find((x) => x.lane && x.dj === slugKey) ?? null : null;
      const p = state ? endlessSlots(env, cfg, state).find((x) => x.dj === slugKey)
        ?? (laneP ? { ...laneP, name: `Guest DJ · ${who.name}` } : null) : null;
      // PLAY ENDLESS (MC-27): any DJ, into the lane or onto their own preset.
      if (what === "lane") {
        const rooms = parseRoomDevices(env);
        const asked = String(form?.get("device") ?? "").trim();
        const device = rooms.find((r) => r === asked) ?? speakerFor(request, env);
        const whenAsked = String(form?.get("when") ?? "");
        // What to play, for a DJ who is told (Deep Dive's artist, 2026-10-10).
        const wordsAsked = String(form?.get("words") ?? "").replace(/\s+/g, " ").trim().slice(0, 120) || null;
        const r = device ? await playEndless(env, { dj: slugKey, device, budget: { remaining: 40 }, words: wordsAsked,
          when: whenAsked === "now" || whenAsked === "next" ? whenAsked : null }) : { status: "failed" };
        // A start that did not take is said as that, whichever case it was.
        // A start Spotify refused after the DJ took the preset is its own
        // line: the preset did change (the review, 2026-10-09).
        const said = ["started", "carry-on", "own-preset"].includes(r.status) && r.start && r.start !== "ok"
          ? (r.start === "failed" ? "start-failed" : r.start) : r.status;
        // The bar's panel's Nearby (2026-10-24) asks by fetch and stays put.
        if (/application\/json/.test(request.headers.get("accept") ?? "")) {
          return new Response(JSON.stringify({ ok: ["making", "started", "carry-on", "own-preset"].includes(r.status), code: said }), { headers: {
            "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
        }
        const lq = new URLSearchParams({ endless: `lane-${said}` });
        if (r.status === "busy") { lq.set("cur", r.current); if (r.on) lq.set("at", r.on); if (wordsAsked) lq.set("w", wordsAsked); }
        if (wordsAsked && r.status === "making") lq.set("w", wordsAsked);
        if (r.from) lq.set("was", r.from);
        if (device) lq.set("on", device);
        if (r.button) lq.set("n", String(r.button));
        return new Response(null, { status: 303, headers: {
          location: `/buttons/${key}/${slugKey}?${lq}`, "cache-control": "no-store",
          // A Play picks its speaker, as a key's does.
          ...(device ? { "set-cookie": pickCookie(device) } : {}) } });
      }
      // MORE LIKE THIS ON A REQUEST SET (2026-09-27, the now panel): the
      // DJ's program on the Spotify requests preset, playing, is steered as
      // steer_endless steers it — one path — with the rest of the set
      // replaced after the playing song, because a tap is the asking. Tried
      // first when this DJ is on no endless preset, or theirs is not the one
      // playing.
      const steerWords = (pl) => what === "more"
        ? `More like what is playing now${pl?.item?.name ? `: "${String(pl.item.name).slice(0, 80)}"${
          pl.item.artists?.[0]?.name ? ` by ${String(pl.item.artists[0].name).slice(0, 60)}` : ""}` : ""}, and the last few songs`
        : "Change it up: a different corner of your brief from the last few songs";
      const programSteer = async () => {
        let pl = null;
        try { pl = await playerState(env); } catch { return { status: "unknown" }; }
        try {
          const r = await callTool(env, "steer_endless", { words: steerWords(pl), when: "next", replace_rest: true, dj: slugKey },
            { remaining: 20 });
          return { status: r?.status === "asked" || r?.status === "steered" ? "asked" : "failed" };
        } catch (e) {
          const m = String(e?.message ?? e);
          return { status: /runs are used up/.test(m) ? "day-cap" : /limiting this account/.test(m) ? "throttled"
            : m.includes(NO_CURATOR) ? "no-curator"
            : /steering works while|is not the one playing|names no DJ|took over/.test(m) ? "not-playing" : "failed" };
        }
      };
      // Everything but "put" and "new" is for the preset this DJ is on.
      if (what !== "put" && what !== "new" && !p && !(what === "more" || what === "change")) {
        return roomRefuse(404, "This DJ is not on an endless preset here.");
      }
      let out = { status: "failed" };
      const q = new URLSearchParams();
      if (what === "put") {
        // PUT ON A PRESET (MC-24): this DJ onto the slot named, swapping with
        // whoever is there if this DJ holds another.
        const n = Number(form?.get("btn"));
        q.set("n", String(n));
        const leaving = state ? endlessSlots(env, cfg, state).find((x) => x.button === n)?.dj ?? null : null;
        out = Number.isInteger(n) ? await endlessAssign(env, { dj: slugKey, button: n }) : { status: "no-slot" };
        if (out.status === "done") {
          if (leaving) q.set("was", leaving);
          if (out.swapped) q.set("sw", String(out.swapped));
          if (out.noFresh?.includes(n)) out.status = "done-nofresh";
        }
      } else if (what === "new") {
        // A NEW HOUSE DJ PRESET (2026-10-18): a number the house does not
        // use, while it has fewer than four; this DJ's playlist (the one they
        // gave up, so there is never a second list of the same name, else a
        // new one); the preset added to the setup page's endless DJs; and the
        // first set asked for at once on the picked speaker.
        const n = Number(form?.get("btn"));
        if (Number.isInteger(n)) q.set("n", String(n));
        const room = houseDjRoom(env, cfg);
        const queuedHere = state ? endlessSlots(env, cfg, state).some((x) => x.queued === slugKey) : false;
        // Not while the house waits for its curator (MC-40): a DJ preset is
        // made on the setup page then, with its starter set.
        if (waiting(env)) out = { status: "no-curator" };
        else if (!room || who.needsWords || who.endless === false) out = { status: "not-here" };
        else if (p || queuedHere) out = { status: "mine" };
        else if (room.full) out = { status: "full" };
        else if (!room.free.includes(n)) out = { status: "taken" };
        else {
          const cat = catalogFor(withBudget(env, { remaining: 6 }), "spotify");
          const kept = await programsKV(env).get(retiredKey(slugKey), { type: "json" }).catch(() => null);
          let playlist = null;
          if (kept?.playlist) { try { await cat.items(kept.playlist, null); playlist = kept.playlist; } catch { playlist = null; } }
          if (!playlist) {
            try { playlist = (await cat.createPlaylist({ name: who.name, public: false, description: `${who.name}, endless, on preset ${n}.` }))?.id ?? null; }
            catch { playlist = null; }
          }
          if (!playlist) out = { status: "spotify" };
          else {
            const json = endlessJson(cfg, [...cfg.presets, { button: n, dj: slugKey, playlist, hours: 4 }]);
            try {
              await endlessUpdate(env, (st) => { forgetPreset(st, n); return {}; });
              await choosePageSetting(env, "ENDLESS", json);
              await programsKV(env).put(toSaveKey(n), JSON.stringify({ dj: slugKey, playlist, at: new Date().toISOString() }));
              await programsKV(env).delete(retiredKey(slugKey)).catch(() => {});
              const device = speakerFor(request, env);
              let fresh = { status: "off" };
              if (device) { try { fresh = await endlessStartFresh({ ...env, ENDLESS: json }, { button: n, device }); } catch { fresh = { status: "failed" }; } }
              out = fresh.status === "asked" ? { status: "done", device } : { status: fresh.status === "day-cap" ? "done-nofresh" : "done-later" };
            } catch { out = { status: "failed" }; }
          }
        }
      } else if (what === "giveup") {
        // GIVING A HOUSE DJ PRESET UP (2026-10-18): the number freed, the
        // playlist kept for this DJ, and nothing tops it up any more.
        const pre = p && !p.lane ? cfg.presets.find((x) => !x.lane && x.button === p.button) ?? null : null;
        if (!endlessOnPage(env) || !pre) out = { status: "not-here" };
        else {
          q.set("n", String(pre.button));
          try {
            await endlessUpdate(env, (st) => { forgetPreset(st, pre.button); return {}; });
            await choosePageSetting(env, "ENDLESS", endlessJson(cfg, cfg.presets.filter((x) => x !== pre)));
            await programsKV(env).put(retiredKey(slugKey), JSON.stringify({ playlist: pre.playlist, button: pre.button, at: new Date().toISOString() }));
            await programsKV(env).delete(toSaveKey(pre.button)).catch(() => {});
            out = { status: "done" };
          } catch { out = { status: "failed" }; }
        }
      } else if (what === "saved") {
        // SAVED ON EVERY WIIM, in the household's word (2026-10-18).
        if (p && !p.lane) { await programsKV(env).delete(toSaveKey(p.button)).catch(() => {}); out = { status: "ok" }; }
        else out = { status: "not-here" };
      } else if (what === "fresh") {
        const rooms = parseRoomDevices(env);
        const asked = String(form?.get("device") ?? "").trim();
        const device = rooms.find((r) => r === asked) ?? speakerFor(request, env);
        out = device ? await endlessStartFresh(env, { button: p.button, device }) : { status: "failed" };
        if (out.status === "asked") out.device = device;
      } else if (what === "start") {
        // PLAY, AND PLAY IT NOW (2026-09-24): the preset's list as it stands,
        // on the picked speaker or the one a fresh set could not start on.
        // No curator, no run.
        const rooms = parseRoomDevices(env);
        const asked = String(form?.get("device") ?? "").trim();
        const device = rooms.find((r) => r === asked) ?? speakerFor(request, env);
        if (device) {
          out.device = device;
          try {
            const r = await startPlaylistOnDevice(env, { id: p.playlist, name: p.name, catalog: "spotify" }, device, { remaining: 16 });
            out.status = r?.preset_safe ? "ok" : r?.unverified ? "sent" : "stuck";
            if (out.status !== "stuck") {
              await endlessNoStart(env, p.button, null);
              // The next run of the watch looks, rather than the next idle
              // look up to half an hour on: a session is counted from then.
              await nudgeWatch(env);
            }
          } catch (e) {
            out.status = sleptThrough(e) ? "asleep" : "failed";
            if (out.status === "asleep") await endlessNoStart(env, p.button, { at: Date.now(), device, asleep: true });
            // NOTHING ON IT YET (2026-11-05: Sessions made the house DJ on 6 by
            // hand, its list still empty, and Play said only "That didn't go
            // through"). Spotify refuses to start an empty list, so a Play that
            // failed reads the list once, and an empty one is said, with Start
            // fresh as the button.
            if (out.status === "failed") {
              try {
                const got = await playlistItems(catalogFor(withBudget(env, { remaining: 2 }), "spotify"), p.playlist, null, 1);
                if (got.total === 0) out.status = "empty";
              } catch { /* the plain words */ }
            }
          }
        }
      } else if (what === "steer") {
        // STEER IN YOUR OWN WORDS (2026-11-11), from More on the page of a DJ
        // playing endless: the listener's words go to the curator as the
        // steer the chat and Talk file, and nowhere else. Never a request
        // set's: that page has no box for it.
        const typed = String(form?.get("words") ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
        out = !typed ? { status: "needs-words" }
          : await endlessPageSteer(env, { button: p.button, words: typed, by: "typed on the DJ page" });
        if (out.status === "asked") q.set("w", typed);
      } else if (what === "more" || what === "change") {
        out = p ? await endlessPageSteer(env, { button: p.button, words: steerWords, leaveWords: what === "change" }) : { status: "off" };
        if (out.status === "off" || out.status === "not-playing") {
          const r = await programSteer();
          if (r.status !== "not-playing" || !p) out = r;
        }
      }
      // The now panel's steer (2026-09-25) asks by fetch and stays put.
      if (/application\/json/.test(request.headers.get("accept") ?? "") && (what === "more" || what === "change")) {
        return new Response(JSON.stringify({ ok: ["asked", "ok", "sent"].includes(out.status), code: out.status }), { headers: {
          "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
      }
      q.set("endless", `${what}-${out.status}`);
      if (out.device) q.set("on", out.device);
      return new Response(null, { status: 303, headers: {
        location: `/buttons/${key}/${slugKey}?${q}`, "cache-control": "no-store",
        ...(out.device ? { "set-cookie": pickCookie(out.device) } : {}) } });
    }

    const roomAsk = url.pathname.match(/^\/buttons\/([A-Za-z0-9_-]{8,128})\/([a-z0-9-]{1,40})\/request$/);
    if (roomAsk) {
      const key = env.PROGRAM_LIBRARY_KEY;
      if (!key || !sameSecret(roomAsk[1], key)) return notFound();
      if (env.REQUESTS_ENABLED !== "true") return notFound();
      const base = `/buttons/${key}`;
      if (request.method !== "POST") {
        return roomRefuse(405,
          "This is the request form's target and only accepts POST — a link " +
          "or a refresh lands here as a GET. Go back to the DJ's page.");
      }
      const origin = request.headers.get("origin");
      if (origin && origin !== "null" && origin !== url.origin) {
        return roomRefuse(403,
          `This form was submitted from ${origin}, not from ${url.origin}.`);
      }
      // An old key is its DJ's (the merges, 2026-10-13): the page it goes
      // back to is the one the ledger and the Shelf read.
      const slugKey = house(env).djs[roomAsk[2]]?.key ?? roomAsk[2];
      let fields = {}, startOn = null;
      try {
        const form = await request.formData();
        fields = { mood: form.get("mood"), length: form.get("length"), avoid: form.get("avoid"),
          // The ONLY value that means yes is the one the rendered box sends. An
          // unticked checkbox sends no field at all, so absent is false without
          // asking — which is the fail-safe this feature needs in the direction
          // that matters: nothing is kept unless it was asked for, and a
          // hand-built POST cannot turn it on with a truthy-looking string.
          keep: form.get("keep") === "1", notes: form.get("notes"), service: form.get("service") };
        // PLAY WHEN READY (2026-11-15): the box's own value and a speaker of
        // this house's, or it is not asked. The set then starts as a voice
        // ask's does (asks.js startAsked).
        const on = String(form.get("device") ?? "").trim();
        if (form.get("start") === "1" && parseRoomDevices(env).includes(on)) startOn = on;
      } catch { /* no body reads as empty, and empty is refused there */ }
      let extra = null;
      if (startOn) { try { extra = await startExtra(env, startOn); } catch { extra = { via: "form", device: startOn }; } }
      // The filing itself is shared with Talk's ask_dj (MC-36, asks.js).
      const out = await fileAsk(env, ctx, { slug: slugKey, ...fields, ...(extra ? { extra } : {}) });
      if (out.refuse) return roomRefuse(out.refuse.status, out.refuse.say);
      return new Response(null, {
        status: 303,
        headers: { location: `${base}/${slugKey}?ask=${out.code}${startOn && out.code === "sent" ? `&on=${encodeURIComponent(startOn)}` : ""}`,
          "cache-control": "no-store" },
      });
    }

    // The lifecycle's exits: withdraw a pending request, or acknowledge a
    // needs-attention card. Same key and Origin discipline as every form,
    // and deliberately NOT behind REQUESTS_ENABLED — an exit stays open
    // after the entrance closes: a request submitted before a switch-off
    // must still be dismissible.
    const roomAskExit = url.pathname.match(/^\/buttons\/([A-Za-z0-9_-]{8,128})\/([a-z0-9-]{1,40})\/request\/(dismiss|ack)$/);
    if (roomAskExit) {
      const key = env.PROGRAM_LIBRARY_KEY;
      if (!key || !sameSecret(roomAskExit[1], key)) return notFound();
      const base = `/buttons/${key}`;
      if (request.method !== "POST") {
        return roomRefuse(405,
          "This is a card action's target and only accepts POST. Go back to " +
          "the DJ's page.");
      }
      const origin = request.headers.get("origin");
      if (origin && origin !== "null" && origin !== url.origin) {
        return roomRefuse(403,
          `This form was submitted from ${origin}, not from ${url.origin}.`);
      }
      const slugKey = roomAskExit[2];
      if (!house(env).djs[slugKey]) return roomRefuse(404, `No DJ named "${slugKey.slice(0, 60)}".`);
      if (!env.STATION) return roomRefuse(500, "The request ledger is not configured here.");
      let id = "";
      try {
        const form = await request.formData();
        id = String(form.get("request_id") ?? "").trim();
      } catch { /* empty refuses below */ }
      const back = (code) => new Response(null, {
        status: 303,
        headers: { location: `${base}/${slugKey}?ask=${code}`,
          "cache-control": "no-store" },
      });
      if (!/^[A-Za-z0-9-]{1,64}$/.test(id)) return back("gone");
      try {
        // The row must belong to THIS DJ's page: a forged id in the hidden
        // field cannot reach another DJ's request through this form.
        const got = await station(env, "get", { id });
        if (!got.ok || got.row.dj !== slugKey) return back("gone");
        const out = await station(env,
          roomAskExit[3] === "dismiss" ? "dismiss" : "acknowledge", { id });
        if (out.ok) return back(roomAskExit[3] === "dismiss" ? "dismissed" : "acked");
        // The refusal carries the state it refused FROM — the `got` read is
        // already stale if a curator claimed in between.
        return back(out.code === "bad-transition" && out.state === "claimed"
          ? "working" : "gone");
      } catch {
        // The ledger not answering is not the request having moved on — the
        // card is probably still there, and "gone" beside it would be a
        // page arguing with itself.
        return back("exitfail");
      }
    }

    // Play: POST only, same origin discipline as the chooser, and the form may
    // name a DJ only through the path and a speaker only off the allowlist —
    // play_playlist would accept any playlist and any device, and a hidden
    // form field must not inherit that reach.
    const roomPlay = url.pathname.match(/^\/buttons\/([A-Za-z0-9_-]{8,128})\/([a-z0-9-]{1,40})\/play$/);
    if (roomPlay) {
      const key = env.PROGRAM_LIBRARY_KEY;
      if (!key || !sameSecret(roomPlay[1], key)) return notFound();
      const base = `/buttons/${key}`;
      if (request.method !== "POST") {
        return roomRefuse(405,
          "This is the play form's target and only accepts POST — a link or a " +
          "refresh lands here as a GET. Go back to the presets page and press Play.");
      }
      const origin = request.headers.get("origin");
      if (origin && origin !== "null" && origin !== url.origin) {
        return roomRefuse(403,
          `This form was submitted from ${origin}, not from ${url.origin}.`);
      }
      const slugKey = house(env).djs[roomPlay[2]]?.key ?? roomPlay[2];
      if (slugKey === "archive") {
        const slot = house(env).archive;
        return roomRefuse(400,
          "The archive cannot be started from a page — the server has no route " +
          "to the speaker. " + (slot ? `Press ${slot.btn} on the remote; ` : "") +
          "play_archive changes what it holds.");
      }
      // The form, read once and first: a guest's Play names its preset in it.
      // No body at all is the grid's old form, which had no device field.
      let form = null;
      try { form = await request.formData(); } catch { form = null; }
      // FROM THE TV (MC-46; the review of 2026-11-16): a refusal goes back to
      // the TV page as its line, with the tile in hand, never to a page the
      // remote cannot leave.
      const tvFrom = form?.get("back") === "tv" ? String(form?.get("device") ?? "") : null;
      const refuse = (status, why) => tvFrom === null ? roomRefuse(status, why)
        : tvAnswerNote(env, why, tvFrom, Number(form?.get("btn")) || null);
      // WHAT TO START. A DJ's preset or crate, as ever. Since MC-18 stage 4, a
      // DJ on no preset whose set a live guest holds: that guest. And a guest
      // preset itself, from its band on the presets page or step 1 of its save
      // on the Speakers page — a play is not a write, so a guest that is not
      // live yet can be started, which is how a speaker's preset is saved from
      // it. The Tidal one cannot, like any Tidal preset.
      let target;
      if (slugKey === "guest") {
        const gb = Number(form?.get("btn"));
        const g = Object.values(house(env).guest ?? {}).find((x) => x && x.btn === gb) ?? null;
        if (!g) return refuse(404, "There is no guest preset with that number here.");
        if (g.catalog !== "spotify") {
          return refuse(400,
            `${g.name} is on ${catalogFor(env, g.catalog).label}, which cannot be started from a ` +
            `page — playback from here goes through Spotify Connect. Press ${g.btn} on the remote.`);
        }
        target = { pl: { id: g.playlist, name: g.name, via: `alias "${guestAlias(g.catalog)}"`,
          catalog: g.catalog }, btn: g.btn, guest: g };
      } else if (slugKey === "preset") {
        // A PRESET KEY FROM THE SPEAKERS PAGE (MC-19, tasks/done/mc19-key-play.md).
        // Not a press of the key: the playlist on file for that number, over
        // Spotify Connect, on the WiiM named — and only when that speaker's
        // own reading says the key is Spotify. Everything here is free of the
        // network; the one paid check, the playlist's name against the
        // reading's, runs after the throttle refusal and through the route's
        // budget, below, where the other targets' plays begin.
        const n = Number(form?.get("btn"));
        if (!Number.isInteger(n) || n < 1 || n > 12) {
          return refuse(404, "There is no preset with that number — the remote has 1 to 12.");
        }
        const boxes = parseSpeakers(env);
        const wanted = String(form?.get("device") ?? "").trim();
        const box = boxes.find((sp) => sp.name === wanted) ?? null;
        // A ROOM THAT IS NOT A WIIM, FROM THE TV PAGE (MC-46): an Echo has no
        // keys to read, so its tiles there are the house's own presets, as in
        // a house with no WiiM addresses. Only for a room the play form may name.
        const ownRoom = !boxes.length || (!box && form?.get("back") === "tv" && otherRooms(env).includes(wanted));
        const ownFile = ownRoom ? presetOnFile(env, n) : null;
        if (ownRoom) {
          // A HOUSE WITH NO WIIM ADDRESSES (MC-31): the house's own preset, on
          // a speaker chosen at setup. Nothing is read from the speaker, so
          // there is no saved name to check the playlist against.
          const rooms = parseRoomDevices(env);
          if (!rooms.includes(wanted)) {
            return refuse(400, `"${wanted.slice(0, 60)}" is not one of this house's speakers` +
              `${rooms.length ? ` (${rooms.join(", ")})` : ""}. Nothing was played.`);
          }
          if (!ownFile) return refuse(400, `This house has no Spotify playlist on preset ${n}. Nothing was played.`);
          target = { pl: { ...ownFile, name: ownFile.name ?? ownKeyName(env, n) }, btn: n, guest: null,
            preset: { n, box: { name: wanted, slug: speakerSlug(wanted) }, saw: null, own: true } };
        } else if (!box) {
          return refuse(400, boxes.length
            ? `The preset keys belong to the speakers this house named (${boxes.map((b) => b.name).join(", ")}); ` +
              `"${wanted.slice(0, 60)}" is not one of them. Nothing was played.`
            : "This house has named no WiiM speakers (WIIM_SPEAKERS), so no preset key can be played from a page.");
        }
        if (!target) {
        const rec = (await readReadings(env, [box]))[box.slug];
        if (!rec) {
          return refuse(400, `No phone has read the ${box.name} yet, so this page cannot tell what preset ${n} ` +
            "holds there. Read the speakers first. Nothing was played.");
        }
        const held = rec.presets.find((x) => x.btn === n) ?? null;
        if (!held) {
          return refuse(400, `The ${box.name} has nothing saved on preset ${n}, as the speakers were last read. ` +
            "Nothing was played.");
        }
        if (held.source !== "Spotify") {
          return refuse(400, `The ${box.name} holds ${held.name} (${held.source ?? "not Spotify"}) on preset ${n} — ` +
            "nothing this server can start, since playback from here goes through Spotify Connect. " +
            `Press ${n} on the remote.`);
        }
        const onFile = presetOnFile(env, n);
        if (!onFile) {
          return refuse(400, `The ${box.name} holds ${held.name} on preset ${n}, but this house has no Spotify ` +
            `playlist on file for ${n}, so there is nothing to start it from. Nothing was played.`);
        }
        target = { pl: { ...onFile, name: held.name }, btn: n, guest: null,
          preset: { n, box, saw: held.name } };
        }
      } else {
        const dj = house(env).djs[slugKey];
        if (!dj) return refuse(404, `No DJ named "${slugKey.slice(0, 60)}".`);
        const places = djPlaces(dj, dj.button ? {} : await guestHolders(env));
        const place = places ? (places[0] ?? null) : null;
        if (places && !place) {
          return refuse(400,
            `${dj.name} has no set on a guest preset now — each holds one set at a time, and ` +
            `another has taken its place. Ask ${dj.name} for a set, or put one back from the ` +
            "shelf. Nothing was played.");
        }
        const cat = place ? place.catalog : dj.catalog;
        // The same refusal refuseToStart makes for the tools, as a page: the
        // card never offers this Play, so only a hand-built POST gets here.
        if (cat && cat !== "spotify") {
          const label = catalogFor(env, cat).label;
          return refuse(400, place?.kind === "guest"
            ? `${dj.name}'s set is on the ${label} requests preset, which cannot be started from a page ` +
              "— playback from here goes through Spotify Connect. " +
              `Press ${place.guest.btn} on the remote.`
            : `${dj.name} sits on a ${label} preset, which ` +
              "cannot be started from a page — playback from here goes through " +
              `Spotify Connect. Press ${dj.btn} on the remote.`);
        }
        const pid = place ? place.pid : configuredPlaylistId(env, dj.alias);
        if (!pid) {
          return refuse(500, dj.button
            ? `${dj.name} is on ${dj.button}, but BUTTONS gives that button no ` +
              "playlist this server can resolve."
            : `${dj.name} has no playlist this server can resolve — no preset, and ` +
              "nothing of theirs on a requests preset.");
        }
        target = { pl: { id: pid, name: dj.name,
          via: `alias "${place?.kind === "guest" ? guestAlias(cat) : dj.alias}"`, catalog: cat },
          btn: dj.btn, guest: null };
      }

      // Named on the DJ page's picker; remembered per DJ for the grid, which
      // has no room for one; DEFAULT_DEVICE if neither. Resolved HERE rather
      // than sent as a hidden field, so the label on the card and the room the
      // press reaches read from one place.
      // Three doors: the wall, the DJ page, and — since MC-12 — the Speakers
      // page, whose Play is step 1 of a re-save and must land back on the
      // open band for the speaker it just started.
      let device = String(form?.get("device") ?? "").trim();
      const pause = form?.get("pause") === "1";
      const toSpeakers = form?.get("back") === "wiim";
      const back = form?.get("back") === "dj" ? `${base}/${slugKey}` : base;
      // The playing band's circle shows a pause glyph, so its press pauses
      // — a glyph that said one thing while the press did another would be
      // the page lying. Back to the wall, which re-reads the player and draws
      // what is true; a failed pause leaves the band lit, which is the truth.
      // Spotify's quota: a press now would be refused, so it is refused here
      // in words, before anything is sent (2026-09-06).
      const throttle = await throttledUntil(env);
      if (throttle) {
        return refuse(503,
          `Spotify is limiting this account's requests for about ${waitWords(minutesLeft(throttle))} ` +
          "more (quota exceeded), so this site cannot start or pause a speaker until then. " +
          "Nothing was sent. The presets on the speaker itself still work.");
      }
      // THE SAME PAUSE AS THE BAR'S (the review, 2026-10-09): the device
      // Spotify plays on, by its id, written down for the bar's play-again,
      // and an outcome the landing page says in words. It was a bare PUT
      // with every error swallowed and nothing said.
      if (pause) {
        let pz = "ok";
        try {
          const envB = withBudget(env, { remaining: 8 });
          const st = await playerState(envB);
          if (!st?.device?.id || st.is_playing !== true) pz = "gone";
          else await pauseNoted(env, envB, st, st.device.name, parseSpeakers(env));
        } catch (e) { pz = e?.status === 404 ? "gone" : "failed"; }
        return new Response(null, {
          status: 303, headers: { location: `${back}${back.includes("?") ? "&" : "?"}paused=${pz}`, "cache-control": "no-store" } });
      }
      // A preset key names its WiiM and nothing else: no remembered room, no
      // default, or a key could play in a room whose reading nobody checked.
      if (!device && target.preset) device = target.preset.box.name;
      if (!device) device = speakerFor(request, env) ?? "";
      const allowed = parseRoomDevices(env);
      if (!allowed.includes(device)) {
        return refuse(400,
          `"${device.slice(0, 60)}" is not one of the configured speakers ` +
          `(${allowed.join(", ")}). Nothing was played.`);
      }

      const budget = { remaining: 40 };
      // THE PAID HALF OF A PRESET KEY'S GATE (MC-19): the playlist on file
      // must still carry the name the speaker saved the key under. One read,
      // through the route's budget, after the throttle refusal above — never
      // while building the target (Codex MC19-REVIEW-7f3a). A speaker's key
      // carries no playlist id, so the name is the only thing the two can
      // agree on; a rename on Spotify, or a re-save on the box, is a mismatch
      // until the key is re-saved and re-read, and that is correct.
      // An endless preset's playlist is the house's own, kept through every
      // swap, so its renamed list never matches the name the speaker saved
      // it under until it is saved again — and playing it is the first step
      // of that save (the review, 2026-10-09: "Save again" keys could only
      // refuse). The name check is for the old aliases alone.
      if (target.preset && !target.pl.endless && !target.preset.own) {
        const { n, box, saw } = target.preset;
        let meta = null;
        try { meta = await catalogFor(withBudget(env, budget), "spotify").playlist(target.pl.id); } catch { meta = null; }
        if (!meta?.name) {
          return refuse(502, `Could not read the playlist on file for preset ${n} from Spotify just now, so its ` +
            `name could not be checked against what the ${box.name} holds. Nothing was played.`);
        }
        if (!sameName(meta.name, saw)) {
          return refuse(409, `The ${box.name} calls preset ${n} "${saw}"; the playlist on file for ${n} is ` +
            `"${meta.name}". They no longer match — re-save the preset on the speaker, then Read again — so ` +
            "nothing was played.");
        }
      }
      let played = "failed";
      const w = [];
      try {
        const out = await startPlaylistOnDevice(env, target.pl, device, budget);
        played = out.preset_safe ? "ok" : out.unverified ? "sent" : "stuck";
        if (out.shuffle_warning) w.push("shuffle");
        if (out.repeat_warning) w.push("repeat");
        // The device warning — found by a remembered id, the name may have
        // changed — stays in the tool's answer for Claude and is not a
        // sentence for the page: the press worked, and there is nothing a
        // person can do with it at that moment (the owner, 2026-09-05).
      } catch (err) {
        // A Spotify 4xx and an absent speaker are one catch and were one
        // message, so a sleeping WiiM read as an error in the service. The
        // speaker being missing from the Connect list is its own outcome: the
        // fix is a nudge on the device, not a retry here.
        // Loaded has the words for a sign-out; the other pages' "failed" stands.
        played = err?.noSuchDevice ? "asleep"
          : err?.code === "spotify-signed-out" && target.guest && !target.preset && !toSpeakers ? "signedout" : "failed";
      }
      // AN ENDLESS PLAYLIST, STARTED HERE (2026-09-27): the next run of the
      // watch looks, as after a DJ page's Play. Left to the idle look, a short
      // leftover list (The Selector's six songs) ran out before it was seen.
      if (played !== "failed" && played !== "asleep" &&
          parseEndless(env)?.presets.some((p) => p.playlist === target.pl.id)) {
        await nudgeWatch(env);
      }
      // Redirect rather than render: a refresh must not start the room twice.
      // A guest's comes back to the presets page, which says what went wrong.
      return new Response(null, {
        status: 303,
        headers: {
          location: target.preset
            // A key's Play comes back to the Speakers page with a flash of its
            // own — never ?on= ?played=, which open the re-save checklist.
            ? `${base}/${form?.get("back") === "tv" ? "tv" : "wiim"}?kp=${played}&k=${target.btn}&kon=${encodeURIComponent(target.preset.box.slug)}`
            : toSpeakers
            ? `${base}/wiim?on=${encodeURIComponent(speakerSlug(device))}&ask=${target.btn}&played=${played}#asked`
            : target.guest
            ? `${base}?played=${played}&g=${target.guest.btn}&on=${encodeURIComponent(device)}`
            : `${base}/${slugKey}?played=${played}&on=${
              encodeURIComponent(device)}${w.length ? `&w=${w.join(",")}` : ""}`,
          "cache-control": "no-store",
        },
      });
    }

    // PLAY FROM THE SHELF (2026-09-10). A tap on a row starts that set on a
    // speaker NOW, from the record's own URIs, the way play_uris does — no
    // playlist is written, no preset changes, no backup is spent. Spotify
    // only, because Connect is the only path from a server to a speaker: a
    // Tidal set is put in its DJ's crate from the same row and opened in the
    // Tidal app, and an archive set goes on the archive preset. Each of those
    // is refused here in the words that say what to do instead — the page
    // never offers this Play on their rows, so only a hand-built POST arrives.
    const libPlay = url.pathname.match(/^\/(notes)\/([A-Za-z0-9_-]{8,128})\/play$/);
    if (libPlay) {
      const key = env.PROGRAM_LIBRARY_KEY;
      if (!key || !sameSecret(libPlay[2], key)) return notFound();
      const base = `/${libPlay[1]}/${key}`;
      // The way home is the SHELF, and it says so. `roomRefuse` offers the
      // presets page, which is somewhere this reader was not — and every
      // sentence below tells them to go back to Program Notes (Codex,
      // 2026-09-10). Same page furniture, same nonce, one different link.
      const roomRefuse = (status, why) => roomPage(
        renderRefusal({ why, back: base, backLabel: "back to the Shelf" }),
        { status, headers: { "cache-control": "no-store" } });
      if (request.method !== "POST") {
        return roomRefuse(405,
          "This is the shelf's Play target and only accepts POST — a link or a " +
          "refresh lands here as a GET. Go back to the Shelf and press Play.");
      }
      const origin = request.headers.get("origin");
      if (origin && origin !== "null" && origin !== url.origin) {
        return roomRefuse(403,
          `This form was submitted from ${origin}, not from ${url.origin}.`);
      }
      let slug = "", device = "", filter = "", svcFilter = "", findKeep = null, fromTv = false, fromTvNotes = false, tvFirst = null;
      try {
        const form = await request.formData();
        fromTv = form.get("back") === "tv";
        fromTvNotes = form.get("back") === "tvnotes";
        slug = String(form.get("slug") ?? "").trim();
        device = String(form.get("device") ?? "").trim();
        filter = String(form.get("dj") ?? "").trim();
        svcFilter = String(form.get("svc") ?? "").trim();
        findKeep = shelfFind(form.get("q"));
      } catch { /* no body: refused below as no slug */ }
      // FROM THE TV'S SHELF (MC-46, tvpages.js): every outcome goes back to
      // the TV page as a code it says in its band, on the room played on. A
      // refusal page's way home is the phone's Shelf, which a remote should
      // not land on. The TV's Shelf starts Spotify programs only.
      // From a program's page on the TV (`back=tvnotes`): back to that page,
      // which stays, says what happened and marks the first stop.
      const tvBack = fromTv || fromTvNotes ? (code, extra = {}) => {
        const roomQ = device ? `room=${encodeURIComponent(speakerSlug(device))}` : "";
        const started = code === "ok" || code === "jumbled" || code === "sent";
        const location = !fromTvNotes ? `/buttons/${key}/tv?sp=${code}${roomQ ? `&${roomQ}` : ""}`
          : code === "gone" || !/^[a-z0-9-]{1,80}$/.test(slug) ? `/buttons/${key}/tv/shelf${roomQ ? `?${roomQ}` : ""}`
          : `/buttons/${key}/tv/notes/${slug}?${roomQ ? `${roomQ}&` : ""}from=shelf&sp=${code}${started && tvFirst ? `&uri=${encodeURIComponent(tvFirst)}` : ""}`;
        return new Response(null, { status: 303, headers: { location, "cache-control": "no-store", ...extra } });
      } : null;
      if (!/^[a-z0-9-]{1,80}$/.test(slug)) {
        if (tvBack) return tvBack("gone");
        return roomRefuse(400, "No program was named. Go back to the Shelf and press Play on a row.");
      }
      // Back to the view the press came from — the writer filter is display
      // only, and it is the same field the chooser carries for the same reason.
      const back = (q) => `${base}?${q}${
        /^[a-z0-9-]{1,40}$/.test(filter) ? `&dj=${encodeURIComponent(filter)}` : ""}${
        /^(spotify|tidal|files)$/.test(svcFilter) ? `&svc=${svcFilter}` : ""}${
        findKeep ? `&q=${encodeURIComponent(findKeep)}` : ""}`;
      const rec = await programsKV(env).get(`program:${slug}`, { type: "json" });
      if (!rec) {
        if (tvBack) return tvBack("gone");
        return roomRefuse(404, "That program is not on the shelf any more. Nothing was started.");
      }
      tvFirst = (Array.isArray(rec.sections) ? rec.sections : []).flatMap((x) => (Array.isArray(x?.tracks) ? x.tracks : []))
        .map((t) => String(t?.uri ?? "")).find((u) => /^(spotify|tidal):track:[A-Za-z0-9]{1,30}$/.test(u)) ?? null;
      const title = String(rec.title ?? slug).slice(0, 120);
      const cat = programCatalog(rec);
      if (tvBack && cat !== "tidal" && ((cat && cat !== "spotify") || !programSpotifyUris(rec).uris.length || programSpotifyUris(rec).notSpotify.length)) return tvBack("no");
      // From the TV, a Tidal program plays only on a WiiM the TV shows.
      if (tvBack && cat === "tidal" && !parseSpeakers(env).some((b) => b.name === device)) return tvBack("no");
      if (cat === "files") {
        const slot = house(env).archive;
        return roomRefuse(400,
          `"${title}" is a set from the archive, and nothing here can start it — the ` +
          "server has no route to the speaker. Put it on the archive preset from the " +
          `shelf${slot ? ` and press ${slot.btn} on the remote` : ""}.`);
      }
      // A TIDAL SET, PLAYED BY THE HOME HELPER (MC-25; option A, the owner,
      // 2026-09-24): put on the Tidal guest first when it is not there —
      // activateProgram, the same write and the same guards as "Put on
      // preset", backed up and restorable — then the guest's key pressed on
      // the WiiM the form named, or the default WiiM.
      if (cat === "tidal") {
        const tg = guestFor(env, "tidal");
        const hands = tg?.live ? (await helperView(env)).lan?.hands : false;
        if (hands) {
          let isOn = false;
          try { isOn = (await programsKV(env).get(`current:${tg.playlist}`)) === slug; } catch { isOn = false; }
          let undoKey = "";
          if (!isOn) {
            try {
              const out = await activateProgram(env, slug, { remaining: 40 });
              if (out.activated === false) throw new Error("not put");
              if (out.undo_snapshot) undoKey = out.undo_snapshot;
            } catch (err) {
              if (tvBack) return tvBack(err?.guestBusy ? "tidal-busy" : "failed");
              return new Response(null, { status: 303, headers: {
                location: back(`played=${err?.guestBusy ? "tidal-busy" : "tidal-failed"}&on=&slug=${encodeURIComponent(slug)}`),
                "cache-control": "no-store" } });
            }
          }
          const boxes = parseSpeakers(env);
          const box = boxes.find((b) => b.name === device) ?? boxes.find((b) => b.name === fallbackDevice(env)) ?? boxes[0];
          const code = box ? await helperPress(env, box, tg.btn) : "failed";
          if (tvBack) return tvBack(code === "ok" ? "ok" : "helper", code === "ok" && box ? { "set-cookie": pickCookie(box.name) } : {});
          return new Response(null, { status: 303, headers: {
            location: back(`played=${code !== "ok" ? "helper" : isOn ? "ok" : "ok-put"}&on=${encodeURIComponent(box?.name ?? "")}&slug=${encodeURIComponent(slug)}${
              undoKey ? `&undo=${encodeURIComponent(undoKey)}` : ""}`),
            "cache-control": "no-store",
            ...(code === "ok" && box ? { "set-cookie": pickCookie(box.name) } : {}) } });
        }
      }
      if (cat && cat !== "spotify") {
        if (tvBack) return tvBack("no");
        const label = catalogFor(env, cat).label;
        const dj = programDj(env, rec.dj);
        return roomRefuse(400,
          `"${title}" is on ${label}, which cannot be started from a page — playback ` +
          `from here goes through Spotify Connect, and ${label} has no such path ` +
          `from a server. ${dj?.btn && dj.catalog === cat
            ? `Put it on ${dj.name}'s preset from the shelf and press ${dj.btn} on the remote.`
            : `Load it on a ${label} preset from the shelf, if one is live, and press its number on the remote.`} Nothing was started.`);
      }
      const { uris, notSpotify } = programSpotifyUris(rec);
      if (!uris.length) {
        return roomRefuse(400,
          `"${title}" has no playable tracks recorded, so there is nothing to start.`);
      }
      if (notSpotify.length) {
        return roomRefuse(400,
          `"${title}" has ${plural(notSpotify.length, "track")} recorded that this server ` +
          `cannot start (${notSpotify.slice(0, 2).map((u) => String(u).slice(0, 40)).join(", ")}` +
          `${notSpotify.length > 2 ? ", …" : ""}). Playing the rest would be a different ` +
          "set under this one's name, so nothing was started.");
      }
      // Spotify's quota: a press now would be refused, so it is refused here
      // in words, before anything is sent — the same gate the wall's Play has.
      const throttle = await throttledUntil(env);
      if (throttle) {
        if (tvBack) return tvBack("throttled");
        return roomRefuse(503,
          `Spotify is limiting this account's requests for about ${waitWords(minutesLeft(throttle))} ` +
          "more (quota exceeded), so this site cannot start a speaker until then. " +
          "Nothing was sent. The presets on the speaker itself still work.");
      }
      // The speaker the page's select named; the one the shelf last played
      // on; DEFAULT_DEVICE. Remembered under a key no DJ can have (a slug is
      // [a-z0-9-]), in the same map the DJ pages use, so a lost speaker is
      // filtered out of both the same way.
      if (!device) device = speakerFor(request, env) ?? "";
      if (!device) device = fallbackDevice(env);
      const allowed = parseRoomDevices(env);
      if (!allowed.includes(device)) {
        return roomRefuse(400,
          `"${device.slice(0, 60)}" is not one of the configured speakers ` +
          `(${allowed.join(", ")}). Nothing was played.`);
      }
      // As its preset if one holds it, else as its own tracks (playShelfSet).
      const played = (await playShelfSet(env, rec, uris, device, { remaining: 40 })).code;
      if (tvBack) return tvBack(played, played === "failed" || played === "asleep" ? {} : { "set-cookie": pickCookie(device) });
      // Redirect rather than render: a refresh must not start the room twice.
      return new Response(null, {
        status: 303,
        headers: {
          location: back(`played=${played}&on=${encodeURIComponent(device)}&slug=${encodeURIComponent(slug)}`),
          "cache-control": "no-store",
          // A Play here is a choice of speaker, for every page (2026-09-23).
          ...(played === "failed" || played === "asleep" ? {} : { "set-cookie": pickCookie(device) }),
        },
      });
    }

    // THE SHELF'S READING (readindex.js): every piece the house holds, by
    // artist. The house's own lists only: no Spotify call, no script.
    const libRead = url.pathname.match(/^\/(notes)\/([A-Za-z0-9_-]{8,128})\/reading$/);
    if (libRead) {
      const key = env.PROGRAM_LIBRARY_KEY;
      if (!key || !sameSecret(libRead[2], key)) return notFound();
      if (request.method !== "GET" && request.method !== "HEAD") return new Response("This page only answers GET.", { status: 405, headers: { "cache-control": "no-store" } });
      const r = await readingPage(env, url.searchParams);
      if (r.missing) return new Response(null, { status: 303, headers: { "cache-control": "no-store", location: `/notes/${key}/reading${r.dj ? `?dj=${encodeURIComponent(r.dj)}` : ""}` } });
      const said = /^(kept|unkept|removed|unsearched|full|gone|failed|find-(asked|more|already|found|all|full|cap|no-curator|no-song|failed))$/.exec(url.searchParams.get("said") ?? "")?.[0] ?? "";
      return new Response(renderReading({ self: `/notes/${key}`, room: `/buttons/${key}`, view: r.view, artist: r.artist, dj: r.dj, q: r.q, said,
        saidWords: said.startsWith("find-") ? FIND_SAY[said.slice(5)] ?? "" : "",
        favorites: favsHere(env) ? `/notes/${key}/favorites` : null,
        n: r.n, unreadable: r.unreadable, djName: r.djName, canAsk: findOn(env), ...(await tabState(env)), hmark: await helperView(env) }), { headers: {
        "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff",
        "referrer-policy": "no-referrer", "x-robots-tag": "noindex, nofollow",
        "content-security-policy": "default-src 'none'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
          "font-src https://fonts.gstatic.com; img-src 'self'; manifest-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'" } });
    }
    // KEEP, REMOVE, OR REMOVE A SEARCH, from the Shelf's Reading (readindex.js):
    // a form from the page itself, answered by sending it back to the artist.
    const libReadAct = url.pathname.match(/^\/(notes)\/([A-Za-z0-9_-]{8,128})\/reading\/act$/);
    if (libReadAct) {
      const key = env.PROGRAM_LIBRARY_KEY;
      if (!key || !sameSecret(libReadAct[2], key)) return notFound();
      if (request.method !== "POST") return new Response("This takes a POST, from the Shelf's Reading.", { status: 405, headers: { "cache-control": "no-store" } });
      const origin = request.headers.get("origin");
      if (origin && origin !== "null" && origin !== url.origin) return new Response("Not from this house's own page.", { status: 403, headers: { "cache-control": "no-store" } });
      let form = null;
      try { form = await request.formData(); } catch { form = null; }
      const act = String(form?.get("do") ?? "");
      // FIND MORE for a song's search (readfind.js): a job for the curator, rung.
      let code;
      if (act === "more") {
        try { code = `find-${(await fileMore(env, String(form?.get("slug") ?? ""), { ring: (id) => emitRequestEvent(env, id) })).code}`; } catch { code = "find-failed"; }
      } else {
        code = ["keep", "unkeep", "remove", "unsearch"].includes(act)
          ? await readingAct(env, { act, pk: String(form?.get("pk") ?? ""), slug: String(form?.get("slug") ?? "") }) : "gone";
      }
      const a = /^[a-z0-9]{1,80}$/.exec(String(form?.get("a") ?? ""))?.[0] ?? "";
      const dj = /^(none|[a-z0-9-]{1,60})$/.exec(String(form?.get("dj") ?? ""))?.[0] ?? "";
      const p = new URLSearchParams();
      if (a) p.set("a", a); if (dj) p.set("dj", dj); p.set("said", code);
      return new Response(null, { status: 303, headers: { location: `/notes/${key}/reading?${p}`, "cache-control": "no-store" } });
    }
    // FAVORITES AND JUST PLAYED (favorites.js, favpages.js; the owner,
    // 2026-12-16). Two pages, and three doors: a heart (`tap`, the pages'
    // script, JSON), a form that changes the list (`act`) and a Play.
    const libFav = url.pathname.match(/^\/notes\/([A-Za-z0-9_-]{8,128})\/favorites(?:\/(just|tap|act|play))?$/);
    if (libFav) {
      const key = env.PROGRAM_LIBRARY_KEY, sub = libFav[2] ?? "";
      if (!key || !sameSecret(libFav[1], key) || !favsHere(env)) return notFound();
      const self = `/notes/${key}`, at = `${self}/favorites`;
      const toJson = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store", "x-content-type-options": "nosniff" } });
      if (sub === "tap" || sub === "act" || sub === "play") {
        if (request.method !== "POST") return roomRefuse(405, "This takes a POST, from the house's own pages.");
        const origin = request.headers.get("origin");
        if (sub === "tap" ? origin !== url.origin : origin && origin !== "null" && origin !== url.origin) return roomRefuse(403, "Not from this house's own page.");
        let form = null;
        try { form = await request.formData(); } catch { form = null; }
        const uri = String(form?.get("uri") ?? ""), what = String(form?.get("do") ?? "");
        if (sub === "tap") return toJson(await favTap(env, { uri, on: form?.get("on") === "1", dj: String(form?.get("dj") ?? "") || null }));
        const back = (q, extra = {}) => new Response(null, { status: 303, headers: { location: `${at}${q ? `?${new URLSearchParams(q)}` : ""}`, "cache-control": "no-store", ...extra } });
        const pos = /^\d{1,4}$/.test(String(form?.get("pos") ?? "")) ? Number(form.get("pos")) : null;
        if (sub === "act") {
          if (what === "drop") {
            const out = await favTap(env, { uri, on: false });
            return out.code === "ok" || out.code === "waiting"
              ? back({ out: uri, pos: String(pos ?? 0), t: String(form?.get("t") ?? "").slice(0, 120) }) : back({ said: "failed" });
          }
          if (what === "undo") {
            const out = await favTap(env, { uri, on: true, pos });
            return back({ said: out.code === "ok" ? "undone" : out.code === "waiting" || out.code === "full" ? out.code : "failed" });
          }
          return back({ said: ["library", "empty", "refill"].includes(what) ? await favMend(env, what) : "failed" });
        }
        const rooms = parseRoomDevices(env), named = String(form?.get("device") ?? "").trim();
        const device = named || speakerFor(request, env) || fallbackDevice(env);
        if (!rooms.includes(device)) return roomRefuse(400, `"${device.slice(0, 60)}" is not one of the configured speakers. Nothing was played.`);
        // A cover on the TV names its song and nothing else.
        const kind = ["all", "shuffle", "song", "album"].includes(what) ? what : uri ? "song" : "all";
        const code = await favPlay(env, { what: kind, uri, album: String(form?.get("album") ?? ""), device });
        // From the TV's Favorites: to the TV page, which says what came of it
        // and shows the song as soon as it plays.
        if (form?.get("back") === "tv") return new Response(null, { status: 303, headers: { "cache-control": "no-store",
          location: `/buttons/${key}/tv?room=${encodeURIComponent(speakerSlug(device))}&sp=fav-${code === "stuck" ? "sent" : code === "limited" ? "throttled" : code}`,
          ...(code === "ok" || code === "sent" ? { "set-cookie": pickCookie(device) } : {}) } });
        return back({ played: code, what: kind, on: device }, code === "ok" || code === "sent" ? { "set-cookie": pickCookie(device) } : {});
      }
      if (request.method !== "GET" && request.method !== "HEAD") return roomRefuse(405, "This page only answers GET.");
      const now = Date.now(), q = url.searchParams;
      const who = (dj) => findDj(env, dj)?.name ?? null;
      const tabsP = Promise.all([tabState(env), helperView(env),
        findOn(env) || guardianOn(env) ? readingCount(env).then((n) => ({ href: `${self}/reading`, n }), () => ({ href: `${self}/reading`, n: null })) : null]);
      if (sub === "just") {
        const [just, [tabs, hmark, reading]] = await Promise.all([justPlayed(env), tabsP]);
        const ago = (t) => { const m = Math.max(0, Math.round((now - t) / 60000)); return m < 2 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} hr ago` : houseClockWords(env, new Date(t).toISOString(), now)?.day ?? ""; };
        return roomPage(renderJustPlayed({ self, room: `/buttons/${key}`, just: { ...just, songs: just.songs.map((s) => ({ ...s, who: who(s.dj), when: ago(s.at) })) },
          reading: reading?.href ?? null, n: reading?.n ?? null, hmark, ...tabs }));
      }
      const [list, picked, [tabs, hmark, reading]] = await Promise.all([favList(env, now), pickCheap(env, request), tabsP]);
      const rooms = parseRoomDevices(env), on = String(q.get("on") ?? "");
      const day = (t) => { const w = houseClockWords(env, new Date(t).toISOString(), now); return w ? w.day ?? "today" : ""; };
      const outUri = /^spotify:track:[A-Za-z0-9]{22}$/.exec(q.get("out") ?? "")?.[0] ?? null;
      return roomPage(renderFavorites({ self, room: `/buttons/${key}`, speakers: rooms, device: rooms.includes(picked?.name) ? picked.name : speakerFor(request, env) ?? "",
        list: { ...list, songs: list.songs.map((s) => ({ ...s, who: who(s.dj), when: day(s.at) })) },
        out: outUri && !list.songs.some((s) => s.uri === outUri) ? { uri: outUri, pos: /^\d{1,4}$/.exec(q.get("pos") ?? "")?.[0] ?? "0", title: String(q.get("t") ?? "").slice(0, 120) } : null,
        said: String(q.get("said") ?? ""), all: q.get("all") === "1",
        played: rooms.includes(on) && q.get("played") ? favPlayedWords(String(q.get("played")), String(q.get("what") ?? ""), on, speakerKind(env, on)) : "",
        reading: reading?.href ?? null, n: reading?.n ?? null, hmark, ...tabs }));
    }
    const lib = url.pathname.match(/^\/(notes)\/([A-Za-z0-9_-]{8,128})$/);
    if (lib) {
      const key = env.PROGRAM_LIBRARY_KEY;
      if (!key || !sameSecret(lib[2], key)) return notFound();
      const base = `/${lib[1]}/${key}`;
      const { rows: filed, unreadable, onAir, open } = await shelfState(env);
      // A MERGED DJ'S PROGRAMS ARE THE NEW DJ'S (the merges, 2026-10-13): a
      // set filed as "Sunny" or "Stax" is under Vibe or Soul here, one
      // byline and one filter, as on the DJ's own page. A cut DJ's name
      // finds nobody and stays as written (KRS-One's since Hip Hop was cut,
      // 2026-10-15).
      const rows = filed.map((r) => {
        const now = r?.dj ? findDj(env, r.dj)?.name : null;
        return now && now !== r.dj ? { ...r, dj: now } : r;
      });

      const flash = url.searchParams.get("put")
        ? flashFor(url.searchParams.get("put"), rows, onAir)
        : url.searchParams.get("played")
        ? playedFlash(url.searchParams, rows, parseRoomDevices(env), (n) => speakerKind(env, n))
        : null;
      // The shelf's Play: one speaker select for the page, the last room the
      // shelf played on already chosen. Only where a play can be started —
      // a house with no Spotify login has no Connect path and gets no Play.
      const rooms = parseRoomDevices(env);
      const play = catalogAvailable(env, "spotify")
        ? { action: `${base}/play`, devices: rooms,
            // The one speaker (MC-28). The Shelf runs no script and reads no
            // Spotify, so this is the memo, the helper and the cookie.
            device: (await pickCheap(env, request))?.name ?? speakerFor(request, env),
            ...(await shelfTidalKey(env, request)) }
        : null;
      // Shape-checked before it is rendered into a form value. The real check
      // is on the POST — this only keeps junk out of the page.
      const undoParam = url.searchParams.get("undo") ?? "";
      const loadedRow = /^ok:([a-z0-9-]{1,64})$/.exec(url.searchParams.get("put") ?? "")?.[1] ?? null;
      const undoKey = SNAP_KEY.test(undoParam) && (!loadedRow || onAir?.has?.(loadedRow)) ? undoParam : null;
      // THE NOW BAR, SERVED WHOLE (MC-21). This page cannot fill it with a
      // script: it goes out under `default-src 'none'` with no script-src and
      // no connect-src, and a test asserts it stays script-free. Loosening
      // that was declined — script-free is what this page was built around —
      // so the Shelf reads the player itself and prints the bar filled.
      //
      // It is also the page the bar is most for: every Play here starts a set
      // on a speaker, and Spotify plays in one place per account, so every
      // Play stops whatever the bar is naming. Until now nothing on this
      // screen said what that was.
      //
      const shelfBlock = await throttledUntil(env);
      return new Response(renderLibrary(rows, {
        onAir, action: `${base}/activate`, flash, play, open, blocked: shelfBlock ? waitWords(minutesLeft(shelfBlock)) : null,
        archiveBtn: house(env).archive?.btn ?? null,
        // The durable home for the delete. A request row ages out at 90 days
        // and its card goes with it; a kept page never expires, so the shelf
        // has to be able to remove one long after the ask is forgotten.
        remove: { action: `${base}/unkeep` },
        undo: undoKey ? { key: undoKey, action: `${base}/undo`, loaded: loadedRow } : null,
        // Filtering is display-only, so an unknown value falls back to showing
        // everything rather than being refused.
        dj: url.searchParams.get("dj"), svc: url.searchParams.get("svc"), q: url.searchParams.get("q"), self: base,
        room: `/buttons/${key}`, unreadable, asksOn: env.REQUESTS_ENABLED === "true", ...(await tabState(env)),
        favorites: favsHere(env) ? `${base}/favorites` : null,
        // The Shelf's other list (readindex.js): shown where there is reading, or a way to ask for some.
        reading: await (async () => {
          if (!findOn(env) && !guardianOn(env)) return null;
          let rn = null;
          try { rn = await readingCount(env); } catch { rn = null; }
          return { href: `${base}/reading`, n: rn };
        })(),
        // The house mark beside the "?" (2026-10-22): no script here to ask.
        hmark: await helperView(env),
      }), {
        headers: {
          "content-type": "text/html; charset=utf-8",
          // Unlike a program, this page changes every time one is published.
          // A cached copy is a shelf that is quietly missing the newest thing.
          "cache-control": "no-store",
          "x-content-type-options": "nosniff",
          "referrer-policy": "no-referrer",
          "x-robots-tag": "noindex, nofollow",
          // form-action 'self', not 'none': this page posts back to itself to
          // put a program on the button. Everything else stays shut.
          "content-security-policy":
            // 'self' for the app's stylesheet (MC-37 step D).
            "default-src 'none'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
            // The two hosts the services serve album art from, and no other.
            // Still no scripts.
            "font-src https://fonts.gstatic.com; img-src 'self' https://i.scdn.co https://resources.tidal.com; " +
            // The manifest and the touch icon (MC-14); still no scripts.
            "manifest-src 'self'; form-action 'self'; " +
            "base-uri 'none'; frame-ancestors 'none'",
        },
      });
    }

    // The chooser. POST and never GET: a GET that rewrites a playlist would be
    // fired by link prefetchers and by the preview every chat app builds, so
    // pasting the notes URL into a message could change what the room plays.
    const act = url.pathname.match(/^\/(notes)\/([A-Za-z0-9_-]{8,128})\/activate$/);
    if (act) {
      const key = env.PROGRAM_LIBRARY_KEY;
      // The key is the only thing that stays a bare 404. A wrong key must not
      // learn anything from the reply, including that the route exists.
      if (!key || !sameSecret(act[2], key)) return notFound();
      const base = `/${act[1]}/${key}`;

      // Past the key, say what went wrong. These four failures all answered
      // "not found" and were reported as one symptom, which made a working
      // route indistinguishable from a broken one — a check nobody can read is
      // barely a check.
      const refuse = (status, why) => new Response(`${why}\n`, {
        status,
        headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
      });

      if (request.method !== "POST") {
        return refuse(405,
          "This is the form target, not a page. It only accepts POST — a link " +
          "or a refresh lands here as a GET. Go back to the notes page and " +
          "press the button on the row you want.");
      }
      // Same-origin only. Without this any page anywhere could post a form here
      // on behalf of someone whose browser has the notes page open.
      // Reject a DIFFERENT origin, not an unknown one. Browsers send
      // `Origin: null` from sandboxed and in-app webviews — which is how this
      // page gets opened from a phone most of the time — and treating that as
      // hostile turned a working button into a bare "not found" for exactly the
      // person the feature was built for.
      //
      // Allowing it costs nothing here: the key in the path is already
      // the credential, so anyone able to aim a form at this route can activate
      // a program anyway. The check is worth keeping only for the case it
      // actually catches, which is a real page on a real other domain.
      const origin = request.headers.get("origin");
      if (origin && origin !== "null" && origin !== url.origin) {
        return refuse(403,
          `This form was submitted from ${origin}, not from ${url.origin}. Only ` +
          "the notes page itself can put a program on the button.");
      }

      let slug = "";
      let dj = "";
      let back = "";
      let svcKeep = "", findKeep = null;
      try {
        const form = await request.formData();
        slug = String(form.get("slug") ?? "").trim();
        // Which filter the row was pressed from. Cosmetic, and validated like
        // anything else off a form: it goes straight back into a URL.
        const d = String(form.get("dj") ?? "").trim();
        if (/^[a-z0-9-]{1,64}$/.test(d)) dj = d;
        svcKeep = shelfFilter(null, form.get("svc")).svc ?? "";
        findKeep = shelfFind(form.get("q"));
        // Where to land afterwards. A DJ's own page carries this so a load
        // pressed there does not dump the reader onto the shelf.
        //
        // It names a DJ, never a path. A form field holding a URL — or even a
        // path — is an open redirect waiting to happen, and the destination is
        // composed here from a name that has to be one of ours.
        const r = String(form.get("return") ?? "").trim();
        if (house(env).djs[r] || (r === "archive" && house(env).archive)) back = r;
      } catch { /* not a form body */ }
      if (!slug) {
        return refuse(400,
          "No program was named. If this came from the notes page, it was " +
          "probably rendered by an older version — reload it and try again.");
      }
      if (!/^[a-z0-9-]{1,64}$/.test(slug)) {
        return refuse(400, `"${slug.slice(0, 80)}" is not a program id.`);
      }

      const budget = { remaining: 40 };
      let put = "";
      let undoKey = "";
      try {
        const out = await activateProgram(env, slug, budget);
        put = out.activated === false ? `failed:${slug}` : `ok:${slug}`;
        if (out.undo_snapshot) undoKey = out.undo_snapshot;
      } catch (err) {
        // The reasons are all legitimate — a re-pointed alias, a program with no
        // tracks — and none of them belong on a page anyone with the link can
        // load. The page says it did not happen and the tool says why.
        // One reason is the page's to say (MC-18): a guest being written for a
        // request right now, which a minute fixes. It carries a DJ's key and a
        // service, both checked again where the flash is drawn.
        put = err?.guestBusy
          ? `busy:${slug}:${err.guestBusy.dj ?? ""}:${err.guestBusy.catalog}` : `failed:${slug}`;
      }
      // Redirect rather than render: a refresh must not activate a second time.
      const to = back ? `/buttons/${key}/${back}` : base;
      return new Response(null, {
        status: 303,
        headers: {
          location: `${to}?put=${encodeURIComponent(put)}${
            dj && !back ? `&dj=${encodeURIComponent(dj)}` : ""}${
            svcKeep && !back ? `&svc=${svcKeep}` : ""}${
            findKeep && !back ? `&q=${encodeURIComponent(findKeep)}` : ""}${
            undoKey ? `&undo=${encodeURIComponent(undoKey)}` : ""}`,
          "cache-control": "no-store",
        },
      });
    }

    // A PLAYLIST OF ITS OWN FOR A SHELF PAGE (listen.js, 2026-11-14). The
    // program page's fold in the app posts here. Same key, origin and POST
    // discipline as the chooser: a GET that made a public playlist would be
    // fired by a link preview. It lands back on the page it came from, which
    // then carries the link, or says in a line why it does not.
    // `/unlisten` is its undo (the fold at the page's foot): the playlist
    // leaves the library and the record forgets it; the page stays.
    const listenMake = url.pathname.match(/^\/(notes)\/([A-Za-z0-9_-]{8,128})\/(listen|unlisten)$/);
    if (listenMake) {
      const key = env.PROGRAM_LIBRARY_KEY;
      if (!key || !sameSecret(listenMake[2], key)) return notFound();
      const refuse = (status, why) => new Response(`${why}\n`, {
        status,
        headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
      });
      if (request.method !== "POST") {
        return refuse(405,
          "This is the form target, not a page. It only accepts POST — a link " +
          "or a refresh lands here as a GET.");
      }
      const origin = request.headers.get("origin");
      if (origin && origin !== "null" && origin !== url.origin) {
        return refuse(403,
          `This form was submitted from ${origin}, not from ${url.origin}.`);
      }
      let slug = "", from = "", keepQ = "";
      try {
        const form = await request.formData();
        slug = String(form.get("slug") ?? "").trim();
        keepQ = shelfFilterQs(shelfFilter(form.get("dj"), form.get("svc"), form.get("q")));
        // A DJ, never a path — the rule every form here follows.
        const r = String(form.get("from") ?? "").trim();
        if (house(env).djs[r] || (r === "archive" && house(env).archive)) from = r;
      } catch { /* not a form body */ }
      if (!slug || !/^[a-z0-9-]{1,64}$/.test(slug)) {
        return refuse(400, "No program was named, or the name was not one of ours.");
      }
      const undoing = listenMake[3] === "unlisten";
      if (!undoing && !catalogAvailable(env, "spotify")) {
        return refuse(400, "This house is not signed in to Spotify, so no playlist can be made. Nothing was changed.");
      }
      const out = undoing ? await removeListen(env, slug, { remaining: 4 })
        : await makeListen(env, slug, { remaining: LISTEN_CALLS });
      if (out.code === "gone") {
        return refuse(404, `That program is not on the shelf any more. Nothing was ${undoing ? "changed" : "made"}.`);
      }
      // Redirect rather than render: a refresh must not make a second one.
      return new Response(null, {
        status: 303,
        headers: {
          location: `/buttons/${key}/programs/${slug}?listen=${out.code}${from ? `&from=${encodeURIComponent(from)}` : ""}${keepQ}`,
          "cache-control": "no-store",
        },
      });
    }

    // Take a kept setlist off the shelf. Same key, origin and POST discipline
    // as the chooser, and ONE extra gate that is the whole reason a slug may
    // ride in a form here at all: this deletes a setlist and nothing else. The
    // essays were written in the app and keep their supervised path there
    // (`unpublish_program`, which asks for confirm: true first). Without that
    // gate, a form taking any slug would turn the notes key from "put a set on
    // a button", which has an undo behind it, into "delete anything", which
    // has nothing behind it at all.
    //
    // Deliberately no undo: the decision, recorded in tasks/done/mc08-write-it-up.md,
    // is delete-only, with the honest copy beside the control rather than a
    // confirm dialog — `default-src 'none'` with no script-src rules one out.
    const unkeep = url.pathname.match(/^\/(notes)\/([A-Za-z0-9_-]{8,128})\/unkeep$/);
    if (unkeep) {
      const key = env.PROGRAM_LIBRARY_KEY;
      if (!key || !sameSecret(unkeep[2], key)) return notFound();
      const base = `/${unkeep[1]}/${key}`;
      const refuse = (status, why) => new Response(`${why}\n`, {
        status,
        headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
      });
      if (request.method !== "POST") {
        return refuse(405,
          "This is the form target, not a page. It only accepts POST — a link " +
          "or a refresh lands here as a GET.");
      }
      const origin = request.headers.get("origin");
      if (origin && origin !== "null" && origin !== url.origin) {
        return refuse(403,
          `This form was submitted from ${origin}, not from ${url.origin}.`);
      }

      let slug = "";
      let back = "";
      let keepQ = "";
      try {
        const form = await request.formData();
        slug = String(form.get("slug") ?? "").trim();
        // A DJ, never a path — the same rule the activate form follows.
        keepQ = shelfFilterQs(shelfFilter(form.get("dj"), form.get("svc"), form.get("q")));
        const r = String(form.get("return") ?? "").trim();
        if (house(env).djs[r] || (r === "archive" && house(env).archive)) back = r;
      } catch { /* not a form body */ }
      if (!slug || !/^[a-z0-9-]{1,64}$/.test(slug)) {
        return refuse(400, "No set was named, or the name was not one of ours.");
      }

      const kv = programsKV(env);
      let rec = null;
      // A read that FAILED is not a page that is absent. Reporting "removed"
      // for an unreadable record claims a deletion nobody performed, and the
      // page it names is still up.
      let readFailed = false;
      try { rec = await kv.get(`program:${slug}`, { type: "json" }); }
      catch { readFailed = true; }
      let outcome;
      if (readFailed) {
        outcome = "removefail";
      } else if (!rec) {
        // Already gone is the outcome the page wanted, so it is not a failure.
        outcome = "removed";
      } else {
        // Every shape since 2026-09-13 (the owner: "add a delete button for
        // those too"). A written programme goes the way unpublish_program
        // takes it — a pointer at it, then its record — and a request it was
        // kept from is settled as a setlist's is.
        // Cleanup FIRST, the irreversible delete LAST. Everything before the
        // delete is retryable; once the record is gone, its playlist id and
        // request id go with it and nothing can finish the job — a failure
        // half way through the old order left a dead pointer and a card
        // linking a 404 with no way back to either.
        let cleaned = true;
        try {
          if (rec.playlistId) {
            const cur = await kv.get(`current:${rec.playlistId}`);
            if (cur === slug) await kv.delete(`current:${rec.playlistId}`);
          }
        } catch { cleaned = false; }
        if (cleaned && rec.requestId && env.STATION) {
          try {
            const cleared = await station(env, "keep-removed", { id: rec.requestId });
            // A row that retention has already pruned is as clean as it can
            // get. Counting that as a failure would make exactly the entries
            // this control exists for — kept pages that outlived their
            // 90-day request row — permanently undeletable.
            if (!cleared?.ok && cleared?.code !== "unknown-request") cleaned = false;
          } catch { cleaned = false; }
        }
        // ITS OWN SPOTIFY PLAYLIST (listen.js) leaves the library before the
        // page goes: once the record is gone nothing knows its id, and it
        // would sit on the account's profile for good. Spotify not answering
        // keeps the page, and the press can be made again.
        if (cleaned && listenId(rec)) {
          cleaned = await dropListen(env, rec, { remaining: 4 });
        }
        if (!cleaned) {
          outcome = "removefail";
        } else {
          // A failure HERE leaves the page up with its pointer and its row
          // link already cleared: the page reads as off the button (cosmetic,
          // and the next write there fixes it) and the card loses its delete
          // while the shelf keeps one. Accepted rather than compensated —
          // pressing it again converges, because both cleanups are no-ops the
          // second time, and unwinding two KV writes is more machinery, with
          // its own failure modes, than a self-healing state is worth.
          try { await kv.delete(`program:${slug}`); outcome = "removed"; }
          catch { outcome = "removefail"; }
        }
      }
      const to = back ? `/buttons/${key}/${back}` : base;
      return new Response(null, {
        status: 303,
        headers: { location: `${to}?put=${outcome}${back ? "" : keepQ}`, "cache-control": "no-store" },
      });
    }

    // Undo the load that just happened. Same key, same origin rule, same POST
    // discipline as the chooser — a GET here would be fired by a prefetcher and
    // would silently roll a button back.
    const undo = url.pathname.match(/^\/(notes)\/([A-Za-z0-9_-]{8,128})\/undo$/);
    if (undo) {
      const key = env.PROGRAM_LIBRARY_KEY;
      if (!key || !sameSecret(undo[2], key)) return notFound();
      const base = `/${undo[1]}/${key}`;
      if (request.method !== "POST") {
        return new Response("This is the undo form's target and only accepts POST.\n", {
          status: 405,
          headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
        });
      }
      const origin = request.headers.get("origin");
      if (origin && origin !== "null" && origin !== url.origin) {
        return new Response(`Submitted from ${origin}, not ${url.origin}.\n`, {
          status: 403,
          headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
        });
      }

      let snapshot = "";
      let dj = "", findKeep = null;
      let back = "", loaded = "";
      try {
        const form = await request.formData();
        snapshot = String(form.get("snapshot") ?? "").trim();
        const d = String(form.get("dj") ?? "").trim();
        if (/^[a-z0-9-]{1,64}$/.test(d)) dj = d;
        findKeep = shelfFind(form.get("q"));
        // Same rule as the chooser: a DJ's name, never a path.
        const r = String(form.get("return") ?? "").trim();
        if (house(env).djs[r] || (r === "archive" && house(env).archive)) back = r;
        const l = String(form.get("loaded") ?? "").trim();
        if (/^[a-z0-9-]{1,64}$/.test(l)) loaded = l;
      } catch { /* not a form body */ }

      const budget = { remaining: 40 };
      let flash;
      // The set this Undo was offered for must still be the one on that
      // playlist; another load since means the backup is older than what it
      // would replace (the review, 2026-10-09). KV only.
      let stale = false;
      if (loaded) {
        try {
          const snap = await programsKV(env).get(snapshot, { type: "json" });
          const now = snap?.playlistId ? await programsKV(env).get(`current:${snap.playlistId}`) : null;
          stale = !!now && now !== loaded;
        } catch { stale = false; }
      }
      if (stale) flash = "undostale";
      else try {
        const out = await undoToSnapshot(env, snapshot, budget);
        flash = out.ok ? `undone:${out.tracks}`
          : out.rolledBack === false ? "undopart" : "undofail";
      } catch (err) {
        // Same reasoning as the chooser: the causes are all legitimate and none
        // of them belong on a page anyone with the link can load — but for the
        // guest being written for a request (MC-18), which says so.
        flash = err?.guestBusy
          ? `undobusy:${err.guestBusy.dj ?? ""}:${err.guestBusy.catalog}` : "undofail";
      }
      const to = back ? `/buttons/${key}/${back}` : base;
      return new Response(null, {
        status: 303,
        headers: {
          location: `${to}?put=${encodeURIComponent(flash)}${
            dj && !back ? `&dj=${encodeURIComponent(dj)}` : ""}${
            findKeep && !back ? `&q=${encodeURIComponent(findKeep)}` : ""}`,
          "cache-control": "no-store",
        },
      });
    }

    // The secret lives in the path so the URL alone is the credential —
    // claude.ai custom connectors cannot reliably set custom headers. A bearer
    // token is accepted too, for clients that can.
    const expected = env.MCP_SECRET;
    // No key yet (a new house before its claim made one): no door, the same
    // 404 as a wrong guess.
    if (!expected) return notFound();
    const bearer = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    const ownerOk = sameSecret(url.pathname, `/mcp/${expected}`) ||
      (url.pathname === "/mcp" && sameSecret(bearer, expected));
    // The agent's key opens the same door onto a smaller room. Checked after
    // the owner's so a misconfigured AGENT_SECRET equal to MCP_SECRET reads
    // as the owner, never the other way; absent means the agent path simply
    // does not exist, same 404 as any wrong guess.
    const agentKey = env.AGENT_SECRET;
    const agentOk = !ownerOk && !!agentKey &&
      (sameSecret(url.pathname, `/mcp/${agentKey}`) ||
        (url.pathname === "/mcp" && sameSecret(bearer, agentKey)));
    if (!ownerOk && !agentOk) return notFound();
    const role = ownerOk ? "owner" : "agent";

    if (request.method !== "POST") {
      // No server-initiated messages, so the GET/SSE stream has nothing to say.
      return new Response("method not allowed", { status: 405 });
    }

    // BOUNDED, AND EVERY ENTRY A MESSAGE (the audit of 2026-11-15, the review
    // of 2026-11-19): the body was read whole whatever its size, and a batch
    // of `[null]` threw, a 500 where a refusal belongs. Two megabytes is far
    // above a long read with its notes; a batch holds fifty calls at most.
    let msg;
    try {
      const text = await request.text();
      if (text.length > 2_000_000) return Response.json(rpcError(null, -32600, "request too large"), { status: 413 });
      msg = JSON.parse(text);
    } catch {
      return Response.json(rpcError(null, -32700, "parse error"), { status: 400 });
    }

    const batch = Array.isArray(msg) ? msg : [msg];
    if (!batch.length || batch.length > 50 || batch.some((m) => !m || typeof m !== "object" || Array.isArray(m))) {
      return Response.json(rpcError(null, -32600, "invalid request"), { status: 400 });
    }
    // The setup checklist ticks "Claude app" and the curator from this.
    noteSeen(env, ctx, role === "owner" ? "connector" : "curator");
    // Which app fetched the tool list, and which list it was handed
    // (2026-11-13, settings.js noteToolFetch): what a refresh looks like
    // from here, with nothing asked of the model.
    const userAgent = request.headers.get("user-agent");
    if (batch.some((m) => m?.method === "tools/list")) {
      noteToolFetch(env, ctx, role === "owner" ? "connector" : "curator", userAgent, listStamp(env, role === "agent" ? "agent" : "owner"));
    }
    // The curator checking in (stampCurator): every run starts here.
    if (role === "agent" && batch.some((m) => m?.method === "tools/call" && m?.params?.name === "list_requests")) {
      await stampCurator(env);
      await noteCheckIn(env);
    }
    // Subrequests are budgeted per Worker invocation, not per tool call, and a
    // batch runs many calls inside one. 40 of the free plan's 50 leaves room
    // for a token refresh and the ordinary one-off calls.
    const budget = { remaining: 40 };
    const replies = [];
    const headerVersion = request.headers.get("mcp-protocol-version");
    for (const m of batch) {
      // Notifications have no id and take no response.
      if (m.id === undefined || m.id === null) continue;
      replies.push(await handleRpc(env, m, budget, role, { ...requestVersion(m, headerVersion), ctx, client: toolClient(userAgent) }));
    }
    if (!replies.length) return new Response(null, { status: 202 });
    // A version this door does not speak is a 400 in the modern era, so a
    // client can tell a modern server from a legacy one by its body.
    const refused = !Array.isArray(msg) && replies[0]?.error?.code === -32022;
    return Response.json(Array.isArray(msg) ? replies : replies[0], { status: refused ? 400 : 200 });
}
