// THE TABLET DOOR (the owner, 2026-12-20: "i like the tablet look", "yes
// build it properly"; the look itself is touch.js).
//
// `/buttons/<key>/tablet` leaves a cookie in that browser and goes on to the
// TV's page; while the cookie is there, routes.js draws every TV screen for
// that browser by touch. `/buttons/<key>/tablet?off=1` takes the cookie away
// and opens the phone's pages. A browser without the cookie, the TV's among
// them, gets the screens it always got. The way in, besides the address: the
// sign-in page a new phone or tablet lands on (programs.js setupPhoneHtml).
import { sameSecret } from "./claim.js";

export const TABLET_COOKIE = "fmtab";
const YEAR = 31536000;

export function isTablet(request) {
  return /(?:^|;\s*)fmtab=1(?:;|$)/.test(request.headers.get("cookie") ?? "");
}

// HANDS-FREE TALK ON A TABLET (the owner, 2026-12-20, after the trial: "i didnt
// like the audio hands free on... but lets keep the option"). Off unless the
// tablet's Talk screen's own switch was tapped (touch.js leaves this cookie),
// and only where the house's hands-free setting (TALK_HANDSFREE) is on too.
// On the TV the room goes quiet for a call (the Denon goes to the TV); on a
// tablet the music plays on, so it stays a choice.
export function tabletHandsFree(request) {
  return /(?:^|;\s*)fmtabhf=1(?:;|$)/.test(request.headers.get("cookie") ?? "");
}

// The door. Null for any other address.
const DOOR = /^\/buttons\/([A-Za-z0-9_-]{8,128})\/tablet$/;
export function tabletDoor(request, env, url) {
  const m = DOOR.exec(url.pathname);
  if (!m) return null;
  const key = env.PROGRAM_LIBRARY_KEY;
  if (!key || !sameSecret(m[1], key)) return new Response("not found", { status: 404 });
  if (request.method !== "GET") return new Response("This address only answers GET.", { status: 405, headers: { allow: "GET" } });
  const off = url.searchParams.get("off") === "1";
  const room = url.searchParams.get("room");
  const to = off ? `/buttons/${key}/wiim` : `/buttons/${key}/tv${room && /^[a-z0-9-]{1,40}$/.test(room) ? `?room=${room}` : ""}`;
  return new Response(null, { status: 303, headers: { location: to, "cache-control": "no-store",
    "set-cookie": `${TABLET_COOKIE}=${off ? "" : "1"}; Path=/; Max-Age=${off ? 0 : YEAR}; SameSite=Lax; Secure` } });
}
