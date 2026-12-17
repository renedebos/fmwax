// THE SHELF'S FAVORITES AND JUST PLAYED (the owner, 2026-12-16, the canvas
// "Favorite songs"). Both are pages of the Shelf with the now bar and a
// script, unlike the Shelf's other two lists: a heart answers in place, and
// About this song opens in the bar's own panel.
import { NB_HEART, ROOM_CSS, WALL_FONTS, appMeta, esc, head, helperMark, icon, pageHelp, shelfSwitch, shutWords, tabBar } from "./programs.js";

const NOTE = `<svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l10-2v12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path><circle cx="6.5" cy="18" r="2.6" fill="none" stroke="currentColor" stroke-width="2"></circle><circle cx="16.5" cy="16" r="2.6" fill="none" stroke="currentColor" stroke-width="2"></circle></svg>`;
const DOTS = `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.8" fill="currentColor"></circle><circle cx="12" cy="12" r="1.8" fill="currentColor"></circle><circle cx="19" cy="12" r="1.8" fill="currentColor"></circle></svg>`;
const PLAY = `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"></path></svg>`;
const MIX = `<svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h4l9 10h5M3 17h4l3-3.4M13.5 9.7L16 7h5M18 4l3 3-3 3M18 14l3 3-3 3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg>`;
const OUT = `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 7h8v8M17 7 7 17"></path></svg>`;
// A long list draws its first hundred; the rest at a tap.
export const FAV_SHOWN = 100;

const sleeve = (src) => `<span class="fvcv" aria-hidden="true">${/^https:\/\/i\.scdn\.co\//.test(String(src ?? "")) ? `<img src="${esc(src)}" alt="" loading="lazy" width="52" height="52">` : NOTE}</span>`;
const words = (s, by) => `<span class="fvtx"><b>${esc(s.title)}</b><span>${esc(s.artists)}</span><small>${esc(by)}</small></span>`;

const page = ({ title, about, body, self, room, reading, n, hmark, help, owed, talk, loaded, script }) => `${head(title, about,
  ROOM_CSS, WALL_FONTS + appMeta(room))}
<article class="page notes tabbed">
  <header class="masthead shelfhead">
    <div class="shtop pagehead"><h1>Shelf</h1><span class="shtools">${helperMark(hmark ?? {})}${pageHelp("Favorites", help)}</span></div>${
      shelfSwitch({ programs: self, reading, n, favorites: `${self}/favorites`, on: "favorites" })}
  </header>${body}
</article>
${tabBar({ base: room, active: "shelf", owed, shelfHref: self, talk, loaded })}
<script>${script}</script>
</body>
</html>
`;

const HELP = `
      <p>Tap the <b>heart</b> on the bar or in its panel, and the song that is playing is kept here. Tap it again to take it out.</p>
      <p>The list is also a playlist called <b>Favorites</b> in your Spotify. Take a song out or put one in there, and this page follows the next time you open it.</p>
      <p><b>Just played</b> is the last twenty songs you heard, for the one that ended before you got to it. A song skipped in its first half minute is not there, nor one from Tidal or the radio.</p>`;

// What a Play from this page came to.
const PLAY_WHAT = { all: "Favorites", shuffle: "Favorites, mixed up", song: "that song, then the rest of Favorites", album: "the album" };
export function favPlayedWords(code, what, device, kind) {
  const it = PLAY_WHAT[what] ?? PLAY_WHAT.all;
  if (code === "ok") return `Playing ${it} on the ${device}.`;
  if (code === "sent" || code === "stuck") return `Spotify took it for the ${device}, but it is not playing there yet. The speaker is probably asleep or on another input: press play on it once, then try again.`;
  if (code === "asleep") return shutWords(device, kind) ?? `The ${device} is not on Spotify's list right now. Play anything on it for a moment, then try again. Nothing was started.`;
  if (code === "limited") return "Spotify is limiting the house just now, so nothing was started. The presets on the speaker still work.";
  return "Spotify refused that. Nothing was started.";
}
const DONE = { back: "The playlist is back in your Spotify library.", emptied: "Favorites is empty now, here too.",
  refilled: "The songs are back in Favorites.", waiting: "Kept. Spotify follows later.", failed: "That did not work. Try again.",
  undone: "Back in Favorites.", full: "Favorites is full: take some songs out first." };

// `list` is favList's answer, each song with `when` and `who` in words;
// `out` the song just taken out, for its Undo; `said` a code of DONE's or a
// sentence about a Play.
export function renderFavorites({ self, room, list, speakers = [], device = "", out = null, said = "", played = "", all = false, reading = null, n = null, ...tabs }) {
  const at = `${self}/favorites`;
  const act = (what, label) => `<form method="post" action="${esc(at)}/act"><button type="submit" name="do" value="${what}">${label}</button></form>`;
  const line = (text, action = "") => `
  <div class="fvsay" role="status"><span>${text}</span>${action}</div>`;
  const songs = list.songs ?? [], shown = all ? songs : songs.slice(0, FAV_SHOWN);
  const many = (k) => `${k} song${k === 1 ? "" : "s"}`;
  const says = [
    played ? line(esc(played)) : "",
    DONE[said] ? line(DONE[said]) : "",
    out ? line(`${out.title ? esc(out.title) : "The song"} is out of Favorites.`, `<form method="post" action="${esc(at)}/act"><input type="hidden" name="uri" value="${esc(out.uri)}"><input type="hidden" name="pos" value="${esc(out.pos)}"><button type="submit" name="do" value="undo">Undo</button></form>`) : "",
    list.state === "emptied" ? line(`The Favorites playlist in Spotify is empty, and the house remembers ${many(list.n)}. Put them back?`, act("refill", "Put them back") + act("empty", "Keep it empty")) : "",
    list.away ? line("The Favorites playlist was taken out of your Spotify library. The songs are still on it.", act("library", "Put it back")) : "",
    list.state === "limited" ? line(`Spotify is limiting the house for about ${list.mins} more minute${list.mins === 1 ? "" : "s"}, and the songs' names come from there.${list.n ? ` Your ${many(list.n)} ${list.n === 1 ? "is" : "are"} kept.` : ""}`) : "",
    list.state === "unread" ? line(`Spotify did not answer just now.${list.n ? ` Your ${many(list.n)} ${list.n === 1 ? "is" : "are"} kept.` : ""} Open this page again in a moment.`) : "",
    list.long ? line(`The playlist holds more than ${songs.length} songs in Spotify. The first ${songs.length} are here, and a song taken out in Spotify itself keeps its heart here until the list is shorter.`) : "",
    list.waiting && list.state === "ok" ? line(`${list.waiting === 1 ? "One change is" : `${list.waiting} changes are`} not in Spotify yet. They go there when you open this page or tap a heart.`) : "",
  ].join("");
  const row = (s) => `
    <li>${sleeve(s.art)}${words(s, [s.who, s.when].filter(Boolean).join(" · "))}<button type="button" class="fvdots" aria-haspopup="dialog" aria-label="More for ${esc(s.title)}" data-about-out data-song data-t="${esc(s.title)}" data-a="${esc(s.artists)}" data-al="${esc(s.album)}" data-uri="${esc(s.uri)}" data-isrc="${esc(s.isrc)}" data-ms="${esc(s.ms || "")}" data-pos="${esc(s.pos)}"${s.albumUri ? ` data-album="${esc(s.albumUri)}" data-n="${esc(s.albumN)}"` : ""}>${DOTS}</button></li>`;
  const body = `${says}${songs.length ? `
  <form method="post" action="${esc(at)}/play" id="favplay">
    <input type="hidden" name="uri" value=""><input type="hidden" name="album" value="">
    <p class="fvtop"><span><b>${songs.length}</b> song${songs.length === 1 ? "" : "s"} · play goes to the</span>
      <select class="devsel" name="device" data-pick aria-label="Speaker to play on">${speakers.map((d) => `<option${d === device ? " selected" : ""}>${esc(d)}</option>`).join("")}</select></p>
    <div class="fvplay"><button type="submit" class="fvbtn fill" name="do" value="all">${PLAY}Play all</button><button type="submit" class="fvbtn" name="do" value="shuffle">${MIX}Shuffle</button></div>
  </form>` : list.state === "none" ? `
  <p class="standfirst">Nothing here yet. When you hear a song you want to keep, tap the heart on the bar.</p>` : ""}
  <a class="fvjust" href="${esc(at)}/just">Just played<span>catch a song you missed</span>${icon("chevron", 18)}</a>${songs.length ? `
  <ul class="fvlist">${shown.map(row).join("")}
  </ul>${shown.length < songs.length ? `
  <p class="fvtop"><a class="fvbtn small" href="${esc(at)}?all=1">Show all ${songs.length}</a></p>` : ""}${list.pid ? `
  <p class="fvtop"><a class="fvbtn small" href="https://open.spotify.com/playlist/${esc(list.pid)}" rel="noopener noreferrer">Open in Spotify${OUT}</a></p>` : ""}
  <div class="nbsheet" id="favsheet" hidden><div class="nbscrim" data-fv-close></div>
    <div class="nbpanel" role="dialog" aria-modal="true" aria-labelledby="fvt" tabindex="-1"><div class="nbgrip" aria-hidden="true"></div>
      <div class="nbhead"><span class="nbcv" aria-hidden="true"></span><div class="nbhw"><p class="nbs1" id="fvt"></p><p class="nbs2"></p></div></div>
      <button type="submit" class="nbmrow" form="favplay" name="do" value="song"><b>Play it</b><i>then on down the list</i><span class="nbgo" aria-hidden="true">${PLAY}</span></button>
      <button type="button" class="nbmrow" data-fv-about><b>About this song</b><i>and articles about it</i><span class="nbgo" aria-hidden="true">${icon("chevron", 18)}</span></button>
      <button type="submit" class="nbmrow" form="favplay" name="do" value="album"><b>Play the album</b><i></i><span class="nbgo" aria-hidden="true">${PLAY}</span></button>
      <a class="nbmrow" data-fv-album href="#" rel="noopener noreferrer"><b>Album in Spotify</b><i></i><span class="nbgo" aria-hidden="true">${OUT}</span></a>
      <form method="post" action="${esc(at)}/act" id="favout"><input type="hidden" name="uri" value=""><input type="hidden" name="pos" value=""><input type="hidden" name="t" value="">
        <button type="submit" class="nbmrow fvout" name="do" value="drop"><b>Remove from Favorites</b><i></i></button></form>
    </div></div>` : ""}`;
  return page({ title: "Shelf: Favorites", about: "The songs you hearted, newest first.", body, self, room, reading, n, help: HELP, script: FAV_JS, ...tabs });
}

const FAV_JS = `(function () {
  var m = document.getElementById("favsheet"), from = null;
  var play = document.getElementById("favplay"), out = document.getElementById("favout");
  /* A form sent twice by a quick second tap would start the room twice. */
  Array.prototype.forEach.call(document.querySelectorAll("article form, #favsheet form"), function (f) {
    f.addEventListener("submit", function (e) { if (f.__sent) { e.preventDefault(); return; } f.__sent = true; setTimeout(function () { f.__sent = false; }, 8000); });
  });
  window.addEventListener("pageshow", function () { Array.prototype.forEach.call(document.forms, function (f) { f.__sent = false; }); });
  /* A heart tapped on the bar while this list is open: the list read again. */
  document.addEventListener("house:favdone", function () {
    if (!document.documentElement.classList.contains("sheetlock")) location.replace(location.pathname + (/[?&]all=1/.test(location.search) ? "?all=1" : ""));
  });
  if (!m || !window.houseSheet) return;
  var ctl = window.houseSheet(m, function () { if (from) from.focus({ preventScroll: true }); });
  function row(v) { return m.querySelector('button[value="' + v + '"]'); }
  Array.prototype.forEach.call(document.querySelectorAll("[data-song]"), function (b) {
    b.addEventListener("click", function () {
      from = b;
      var g = function (k) { return b.getAttribute("data-" + k) || ""; }, al = g("album");
      m.querySelector(".nbs1").textContent = g("t"); m.querySelector(".nbs2").textContent = [g("a"), g("al")].filter(Boolean).join(" \\u00b7 ");
      var cv = m.querySelector(".nbcv"), pic = b.parentNode.querySelector(".fvcv"); cv.innerHTML = pic ? pic.innerHTML : "";
      play.elements.uri.value = g("uri"); play.elements.album.value = al;
      out.elements.uri.value = g("uri"); out.elements.pos.value = g("pos"); out.elements.t.value = g("t");
      row("album").hidden = !al || !(Number(g("n")) > 1); row("album").querySelector("i").textContent = g("al");
      var a = m.querySelector("[data-fv-album]"); a.hidden = !al; a.href = al ? "https://open.spotify.com/album/" + al.split(":")[2] : "#";
      ctl.open(); m.querySelector(".nbpanel").focus({ preventScroll: true });
    });
  });
  m.querySelector("[data-fv-close]").addEventListener("click", function () { ctl.shut(); });
  m.querySelector("[data-fv-about]").addEventListener("click", function () { var b = from; ctl.shut(function () { if (window.houseAbout) window.houseAbout(b); }); });
  document.addEventListener("keydown", function (e) {
    if (!ctl.isOpen()) return;
    if (e.key === "Escape") { ctl.shut(); return; }
    if (e.key !== "Tab") return;
    var els = Array.prototype.filter.call(m.querySelectorAll("a[href],button"), function (x) { return x.offsetParent !== null; }), a = document.activeElement;
    if (e.shiftKey && (a === els[0] || !m.contains(a) || a.classList.contains("nbpanel"))) { e.preventDefault(); els[els.length - 1].focus(); }
    else if (!e.shiftKey && (a === els[els.length - 1] || !m.contains(a))) { e.preventDefault(); els[0].focus(); }
  });
})();`;

// `just` is justPlayed's answer, each song with `when` and `who` in words.
export function renderJustPlayed({ self, room, just, reading = null, n = null, ...tabs }) {
  const at = `${self}/favorites`;
  const body = `
  <a class="rdback" href="${esc(at)}">${icon("chevronLeft", 18)}Favorites</a>
  <h2 class="rdh">Just played</h2>
  <p class="rdnote">${just.unread ? "What played could not be read just now. Open this page again in a moment."
    : !just.songs.length ? "Nothing yet. A song shows here once it has played for half a minute."
    : `The last ${just.songs.length === 1 ? "song" : `${just.songs.length} songs`}, newest first. Tap a heart to keep one.${just.behind ? " Spotify cannot be asked right now, so the newest may be missing." : ""}`}</p>
  <p class="fvsay" role="status" data-just-say hidden></p>
  <ul class="fvlist" data-just>${just.songs.map((s) => `
    <li data-row="${esc(s.uri)}">${sleeve(s.art)}${words(s, [s.who, s.when].filter(Boolean).join(" · "))}${just.marks ? heart(s) : ""}</li>`).join("")}
  </ul>`;
  return page({ title: "Shelf: Just played", about: "The last songs heard.", body, self, room, reading, n, help: HELP, script: JUST_JS, ...tabs });
}
const heart = (s) => `<button type="button" class="nbheart" data-keep="${esc(s.uri)}" data-dj="${esc(s.dj ?? "")}" data-t="${esc(s.title)}" aria-pressed="${s.on ? "true" : "false"}" aria-label="Favorite: ${esc(s.title)}">${NB_HEART}</button>`;

const JUST_JS = `(function () {
  var say = document.querySelector("[data-just-say]"), list = document.querySelector("[data-just]");
  function press(b) {
    var on = b.getAttribute("aria-pressed") !== "true", uri = b.getAttribute("data-keep"), t = b.getAttribute("data-t");
    if (!window.houseFav) return;
    say.hidden = true;
    window.houseFav.send(uri, on, b.getAttribute("data-dj"), function (a) {
      var m = a.code === "ok" ? "" : a.code === "waiting" ? t + (on ? " is kept" : " is out") + ". Spotify follows " + (a.mins ? "when its limit ends." : "later.") : window.houseFav.says[a.code] || window.houseFav.says.failed;
      say.textContent = m; say.hidden = !m;
    });
  }
  list.addEventListener("click", function (e) { var b = e.target.closest("[data-keep]"); if (b) press(b); });
  /* The bar's heart and this page's are the same heart. */
  document.addEventListener("house:fav", function (e) {
    Array.prototype.forEach.call(list.querySelectorAll("[data-keep]"), function (b) { if (b.getAttribute("data-keep") === e.detail.uri) b.setAttribute("aria-pressed", e.detail.on ? "true" : "false"); });
  });
  /* THE SONG PLAYING NOW is not in Spotify's history yet: the bar knows it,
     so it goes on top as soon as the bar does. */
  function now(o) {
    var row = list.querySelector("[data-now]");
    if (!o || o.state !== "playing" || !o.uri || typeof o.fav !== "boolean") return;
    if (row && row.getAttribute("data-row") === o.uri) return;
    if (row) { row.removeAttribute("data-now"); row.querySelector("small").textContent = [row.getAttribute("data-who"), "just now"].filter(Boolean).join(" \\u00b7 "); }
    var li = null;
    Array.prototype.forEach.call(list.children, function (x) { if (x.getAttribute("data-row") === o.uri) li = x; });
    var who = (o.who && o.who.name) || "";
    if (!li) {
      li = document.createElement("li"); li.setAttribute("data-row", o.uri);
      li.innerHTML = '<span class="fvcv" aria-hidden="true"></span><span class="fvtx"><b></b><span></span><small></small></span>' + ${JSON.stringify(heart({ uri: "", title: "", on: false }))};
      li.querySelector("b").textContent = o.track || ""; li.querySelector(".fvtx span").textContent = o.artists || "";
      if (o.art) { var i = document.createElement("img"); i.alt = ""; i.src = o.sleeve || o.art; li.querySelector(".fvcv").appendChild(i); }
      var b = li.querySelector("[data-keep]"); b.setAttribute("data-keep", o.uri); b.setAttribute("data-t", o.track || ""); b.setAttribute("data-dj", (o.who && o.who.dj) || "");
      b.setAttribute("aria-label", "Favorite: " + (o.track || "")); b.setAttribute("aria-pressed", o.fav ? "true" : "false");
    }
    li.setAttribute("data-now", ""); li.setAttribute("data-who", who);
    li.querySelector("small").textContent = [who, "playing now"].filter(Boolean).join(" \\u00b7 ");
    list.insertBefore(li, list.firstChild);
  }
  document.addEventListener("house:now", function (e) { now(e.detail); });
})();`;
