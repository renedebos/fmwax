// THE TV'S OTHER PAGES (MC-46, tasks/mc46-tv-page.md; the owner, 2026-11-15:
// "do all of them in your order"): the Shelf and a DJ's dials, each a page of
// its own reached from the TV page (tv.js) and going back to it. Both keep
// that page's rules, measured on the Bravia: every control a real button or
// link, the one in hand filled amber, nothing to type in, sizes in rem.
//
// THE SHELF: the programs as covers, newest first, six across. THE PAGE
// ITSELF SCROLLS, not a box inside it (the owner on the Bravia, 2026-11-15:
// the second row was cut off and nothing scrolled): a TV's browser scrolls a
// page by itself, with its cursor at the screen's edge or as focus moves. A cover is a form: its press is the
// Shelf's own Play (/notes/<key>/play) on the room the TV page showed, and it
// comes back to the TV page, which shows the cover large once it plays. Only
// Spotify programs start from here; a Tidal one is dim and says where it
// starts.
//
// THE DIALS, AS SLIDERS (the owner: "i dont like those dials.. can we do
// sliders?"). Each dial is a slider with a − and a + at its ends. The remote
// moves between those two buttons and OK steps the knob, because focus and OK
// are what was measured to work on the TV (whether the Left key reaches a
// page was never seen, so a slider that needs the arrows themselves was not
// built). The cursor can also press anywhere on the track. Apply is the Tune
// route's own POST (/<dj>/tune, tuning.js reads it), back to the TV page.
import { esc, SHAPE_LABELS, spkWords, talkScript } from "./programs.js";
import { TV_ARROWS_JS, TV_BASE_CSS, TV_I_BACK } from "./tv.js";
import { touchClass, touchHead, touchJs } from "./touch.js";
import { STYLES, STYLES_JS, stylesRow } from "./arrivals-styles.js";

const HEAD = (title, css, touch = false) => `<!doctype html>
<html lang="en"${touchClass(touch)}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${esc(title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;600;700;800&display=swap">
<style>${TV_BASE_CSS}${css}
</style>
${touchHead(touch)}</head>
<body>`;

// "1:09:12" and "56:40" as the Shelf says a length on a TV: "1 h 09", "57 min".
export function tvRuntime(r) {
  const m = String(r ?? "").trim().match(/^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})$/);
  if (!m) return "";
  const mins = Math.round((Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3])) / 60);
  return mins >= 60 ? `${Math.floor(mins / 60)} h ${String(mins % 60).padStart(2, "0")}` : `${mins} min`;
}

const SHELF_CSS = `
html,body{height:auto;overflow:visible}
html{overflow-y:auto;overflow-x:hidden;scroll-padding:5.5rem 0 1rem}
main.tvs{box-sizing:border-box;min-height:100vh;padding:0 1.75rem 1.5rem}
.shead{position:sticky;top:0;z-index:1;display:flex;align-items:center;gap:.875rem;padding:1.125rem 0 .75rem;background:var(--ground)}
.shead h1{margin:0;font-size:1.75rem;font-weight:800}
.shead .gap{flex:1}
.snote{margin:0;font-size:1rem;color:var(--ink-3)}.snote b{color:var(--ink)}
.sgrid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:.375rem .25rem}
.sgrid form{display:flex;min-width:0;margin:0}
.prog{box-sizing:border-box;width:100%;display:flex;flex-direction:column;gap:.375rem;padding:.4375rem;border-radius:.75rem;border:0;background:transparent;color:var(--ink);font:inherit;text-align:left;text-decoration:none;cursor:pointer;min-width:0}
div.prog{cursor:default;opacity:.5}
.pcover{position:relative;display:block;width:100%;padding-top:100%;border-radius:.5rem;background:var(--sleeve);overflow:hidden}
.pcover img{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;display:block}
.pt{font-size:.875rem;font-weight:700;line-height:1.2;overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;min-height:2.1rem}
.ps{font-size:.8125rem;color:var(--ink-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gnote{margin:2rem 0;font-size:1.1875rem;line-height:1.4;color:var(--ink-2);max-width:44rem}`;

// `rows`: { id, title, dj, runtime, catalog, image }, newest first. A press
// OPENS the program (its notes, with Play on them: the owner, 2026-11-16,
// "what if I want to listen to other music while reading programs?"), so
// nothing on the Shelf starts music. `action` is unused since then.
export function renderTvShelf({ base, room = null, rows = [], unreadable = false, reading = null, favorites = false, touch = false }) {
  const back = `${base}/tv${room ? `?room=${encodeURIComponent(room.slug)}` : ""}`;
  // Every cover is asked for at once, none "lazy": on the Bravia the lazy
  // ones stayed blank (the owner's photo, 2026-11-15; not seen in a desktop
  // browser, so the cause is believed, not known).
  const cover = (r) => `<span class="pcover">${/^https:\/\//.test(String(r.image ?? "")) ? `<img src="${esc(r.image)}" alt="" decoding="async">` : ""}</span>`;
  const tile = (r) => {
    const cat = r.catalog ?? "spotify";
    const len = tvRuntime(r.runtime);
    const sub = cat === "tidal" ? "Tidal · from the phone" : cat === "files" ? "The archive" : [r.dj, len].filter(Boolean).join(" · ");
    return `
    <a class="prog" href="${esc(base)}/tv/notes/${esc(r.id)}?${room ? `room=${esc(encodeURIComponent(room.slug))}&amp;` : ""}from=shelf" data-f="p:${esc(r.id)}">${cover(r)}<span class="pt">${esc(r.title)}</span><span class="ps">${esc(sub)}</span></a>`;
  };
  const n = rows.length;
  return `${HEAD("The Shelf, on the TV", SHELF_CSS, touch)}
<main class="tvs">
  <header class="shead" data-bar><a class="pill" data-f="back" href="${esc(back)}">${TV_I_BACK}Home</a><h1>The Shelf</h1><span class="gap"></span>` +
    `<p class="snote">${n} program${n === 1 ? "" : "s"}${favorites ? "" : ", newest first"} · a press opens one</p>` +
    // THE READING (readindex.js): the Shelf's other list, as on the phone.
    `${reading ? `<a class="pill" data-f="reading" href="${esc(base)}/tv/reading${room ? `?room=${esc(encodeURIComponent(room.slug))}` : ""}">Reading${reading.n ? ` · ${reading.n}` : ""}</a>` : ""}` +
    // FAVORITES (favorites.js): the Shelf's third list, as on the phone.
    `${favorites ? `<a class="pill" data-f="favorites" href="${esc(base)}/tv/favorites${room ? `?room=${esc(encodeURIComponent(room.slug))}` : ""}">Favorites</a>` : ""}</header>
  ${unreadable ? `<p class="gnote">The Shelf could not be read just now. Try again in a moment.</p>`
    : n ? `<section class="sgrid" aria-label="Programs">${rows.map(tile).join("")}
  </section>` : `<p class="gnote">Nothing is on the Shelf yet. A set a DJ makes and you keep lands here.</p>`}
</main>
<script>
(function () {
  var main = document.querySelector("main.tvs"); if (!main) return;
  ${TV_ARROWS_JS}
  function home() { return main.querySelector("a.prog") || main.querySelector("a.pill"); }
  document.addEventListener("keydown", function (ev) {
    var dir = TV_DIRS[ev.key]; if (!dir || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    var was = document.activeElement;
    setTimeout(function () { if (document.activeElement === was) tvMove(main, dir, home); }, 0);
  });
  var el = tvPlace(main, "tv:shelf", "a.prog") || home(); if (el) el.focus();
})();
</script>
${touchJs(touch)}</body>
</html>
`;
}

// FAVORITES ON THE TV (the owner, 2026-12-16: "why not have the favorites on
// the shelf on the tv app?", then "build it"): the hearted songs as covers,
// newest first. Unlike a program's, a cover's press PLAYS: that song, then on
// down the list, in the room the TV shows; Play all and Shuffle beside the
// name. Taking one out is the heart on the song page while it plays.
// `list` is favList's answer, each song with its DJ's name (`who`).
export const TV_FAV_SHOWN = 60; // ten rows: every cover is asked for at once
const FAV_CSS = `${SHELF_CSS}
.prog.busy .ps{color:var(--focus)}.prog.busy:focus .ps{color:var(--on-focus)}
.pill .pi{margin-right:.125rem}
.prog .pt{min-height:0;-webkit-line-clamp:2}.prog .ps+.ps{margin-top:-.1875rem;color:var(--q-ink)}
.smore{display:flex;justify-content:center;padding:1.25rem 0 .5rem}`;
export function renderTvFavorites({ base, play, room = null, list, all = false, touch = false }) {
  const rq = room ? `?room=${esc(encodeURIComponent(room.slug))}` : "";
  const songs = list.songs ?? [], shown = all ? songs : songs.slice(0, TV_FAV_SHOWN), n = songs.length;
  const PLAY_I = `<svg class="pi" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" fill="currentColor"></path></svg>`;
  const tile = (s, i) => `
    <button type="submit" form="fvp" class="prog" name="uri" value="${esc(s.uri)}" data-f="s:${i}"${i === 0 ? " data-home" : ""}><span class="pcover">${/^https:\/\/i\.scdn\.co\//.test(String(s.art ?? "")) ? `<img src="${esc(s.art)}" alt="" decoding="async">` : ""}</span>` +
    `<span class="pt">${esc(s.title)}</span><span class="ps">${esc(s.artists)}</span>${s.who ? `<span class="ps">${esc(s.who)}</span>` : ""}</button>`;
  const kept = list.n ? ` Your ${list.n} song${list.n === 1 ? " is" : "s are"} kept.` : "";
  const note = {
    none: "Nothing here yet. When you hear a song you want to keep, press the heart on the song page.",
    emptied: `The Favorites playlist in Spotify is empty, and the house remembers ${list.n} songs. Open Favorites on the phone to put them back.`,
    limited: `Spotify is limiting the house for about ${list.mins} more minute${list.mins === 1 ? "" : "s"}, and the songs' names come from there.${kept}`,
  }[list.state] ?? `Spotify did not answer just now.${kept} Open this page again in a moment.`;
  return `${HEAD("Favorites, on the TV", FAV_CSS, touch)}
<main class="tvs">
  <header class="shead" data-bar><a class="pill" data-f="back" href="${esc(base)}/tv/shelf${rq}">${TV_I_BACK}Shelf</a><h1>Favorites</h1><span class="gap"></span>` +
    `${n ? `<p class="snote">${n} song${n === 1 ? "" : "s"} · a press plays${room ? ` on the ${esc(room.name)}` : ""}</p><button type="submit" form="fvp" class="pill" name="do" value="all" data-f="all">${PLAY_I}Play all</button>` +
      `<button type="submit" form="fvp" class="pill" name="do" value="shuffle" data-f="shuffle">Shuffle</button>` : ""}</header>${n ? `
  <form id="fvp" method="post" action="${esc(play)}"><input type="hidden" name="back" value="tv"><input type="hidden" name="device" value="${esc(room?.name ?? "")}"></form>
  <section class="sgrid" aria-label="Favorites">${shown.map(tile).join("")}
  </section>${shown.length < n ? `
  <p class="smore"><a class="pill" data-f="more" href="${esc(base)}/tv/favorites${rq ? `${rq}&amp;` : "?"}all=1">Show all ${n}</a></p>` : ""}${list.long ? `
  <p class="gnote">The playlist holds more than these in Spotify. The first ${n} are here.</p>` : ""}` : `
  <p class="gnote">${esc(note)}</p>`}
</main>
<script>
(function () {
  var main = document.querySelector("main.tvs"); if (!main) return;
  ${TV_ARROWS_JS}
  var born = Date.now(), form = document.getElementById("fvp"), hit = null, was = "";
  function home() { return main.querySelector("[data-home]") || main.querySelector("a.pill"); }
  document.addEventListener("keydown", function (ev) {
    /* The OK that opened this page, still held down, is not a press on the
       first song: here a press starts music. */
    if (ev.key === "Enter" && ev.repeat) { ev.preventDefault(); return; }
    var dir = TV_DIRS[ev.key]; if (!dir || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    var at = document.activeElement;
    setTimeout(function () { if (document.activeElement === at) tvMove(main, dir, home); }, 0);
  });
  main.addEventListener("click", function (ev) { hit = ev.target && ev.target.closest ? ev.target.closest("button") : null; });
  /* Sent once, and said on the button pressed. */
  if (form) form.addEventListener("submit", function (ev) {
    if (form.getAttribute("data-sent") || Date.now() - born < 500) { ev.preventDefault(); return; }
    form.setAttribute("data-sent", "1"); if (!hit) return;
    var w = hit.querySelector(".ps") || hit.lastChild; was = w.textContent; w.textContent = "Starting\u2026"; hit.classList.add("busy");
  });
  window.addEventListener("pageshow", function (ev) {
    if (!ev.persisted || !form) return;
    form.removeAttribute("data-sent");
    if (hit && was) { (hit.querySelector(".ps") || hit.lastChild).textContent = was; hit.classList.remove("busy"); }
  });
  var el = home(); if (el) el.focus();
})();
</script>
${touchJs(touch)}</body>
</html>
`;
}

const TUNE_CSS = `
main.tvt{box-sizing:border-box;width:100vw;height:100vh;padding:1.125rem 2.5rem 1.25rem}
main.tvt form{height:100%;margin:0;display:flex;flex-direction:column;gap:.625rem}
.thead{display:flex;align-items:center;gap:.875rem;flex:0 0 auto}
.thead h1{margin:0;font-size:1.75rem;font-weight:800}
.thead .gap{flex:1}
.tsubl{margin:0;display:flex;align-items:center;gap:.5rem;font-size:.9375rem;color:var(--ink-3);flex:0 0 auto}
.ring{display:inline-block;box-sizing:border-box;width:.875rem;height:.875rem;border-radius:50%;border:.125rem solid var(--q-ink)}
.tlist{display:flex;flex-direction:column;justify-content:center;gap:.375rem;flex:1 1 auto;min-height:0}
.trow{display:grid;grid-template-columns:9rem 3rem minmax(0,1fr) 3rem 8.5rem;align-items:center;gap:.875rem;height:3.5rem}
.tk{font-size:1.125rem;font-weight:700}
.step{box-sizing:border-box;width:3rem;height:3rem;border-radius:50%;border:.125rem solid var(--rule);padding:0;background:transparent;color:var(--ink);font:inherit;font-size:1.625rem;font-weight:600;line-height:1;display:flex;align-items:center;justify-content:center;cursor:pointer}
.sl{position:relative;height:3.5rem;margin:0 1rem;cursor:pointer}
.slbase,.slfill{position:absolute;top:1.125rem;height:.5rem;border-radius:999px}
.slbase{left:0;right:0;background:var(--rule)}
.slfill{left:0;background:var(--q-ink)}
.slstop{position:absolute;top:1.0625rem;width:.625rem;height:.625rem;margin-left:-.3125rem;border-radius:50%;background:#5A5E6A}
.slother{position:absolute;top:1rem;width:.75rem;height:.75rem;margin-left:-.375rem;border-radius:50%;background:var(--q-ink)}
.slknob{position:absolute;top:.4375rem;box-sizing:border-box;width:1.875rem;height:1.875rem;margin-left:-.9375rem;border-radius:50%;background:#FFFFFF;border:.25rem solid var(--ground);box-shadow:0 0 0 .125rem #FFFFFF}
.sllab{position:absolute;top:2.4375rem;font-size:.8125rem;color:var(--ink-3);white-space:nowrap;transform:translateX(-50%)}
.sllab.first{transform:none}.sllab.last{transform:translateX(-100%)}
.sllab.on{color:#FFFFFF;font-weight:800;font-size:.9375rem}
.sllab .ring{width:.625rem;height:.625rem;margin-right:.25rem;border-width:.09375rem}
.tval{font-size:1.25rem;font-weight:800;color:var(--ink)}
.tval.ch{color:var(--focus)}
.tfoot{display:flex;align-items:center;gap:1rem;flex:0 0 auto}
.tfine{margin:0;flex:1;font-size:.9375rem;color:var(--ink-3)}
/* STYLES (New Arrivals, design A, 2026-12-30): a row among the sliders, and a
   screen of tiles in the same form, so nothing moved here is lost. */
.srow{display:grid;grid-template-columns:9rem minmax(0,1fr) auto;align-items:center;gap:.875rem;height:3.5rem}
.srow .tval{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
main.tvt form.picking>:not(.tstyles),main.tvt form:not(.picking)>.tstyles{display:none}
.tstyles{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;gap:.625rem}
.stbar{display:flex;align-items:center;gap:1rem;flex:0 0 auto}
.stbar p{margin:0;font-size:.9375rem;color:var(--ink-3)}
.stseg{display:flex;gap:.375rem;flex:0 0 auto}
.stseg button{height:2.5rem;padding:0 1.125rem;border-radius:999px;border:.125rem solid var(--rule);background:transparent;color:var(--ink-2);font:inherit;font-size:1rem;font-weight:700;white-space:nowrap;cursor:pointer}
.stseg button[aria-pressed=true]{background:var(--ink);border-color:var(--ink);color:var(--ground)}
.stgrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.625rem;flex:1 1 auto;align-content:start;padding-top:.25rem}
.stile{box-sizing:border-box;display:flex;align-items:center;gap:.5rem;height:4.25rem;padding:0 .875rem;border:.125rem solid var(--rule);border-radius:1rem;background:transparent;color:var(--ink);font:inherit;text-align:left;cursor:pointer}
.stile b{flex:1;font-size:1.0625rem;font-weight:700;line-height:1.15}
.stile i{font-style:normal;font-size:.9375rem;color:var(--ink-3)}
.stile[aria-pressed=true]{background:var(--q-deep);border-color:var(--q-deep);color:var(--q-on-deep)}
.stile[aria-pressed=true] i{color:var(--q-on-deep)}
.stile[aria-pressed=true] b::before{content:"\\2713\\00a0"}
.out .stile[aria-pressed=true]{background:transparent;border-color:var(--rule);color:var(--ink-3)}
.out .stile[aria-pressed=true] b{text-decoration:line-through}
.out .stile[aria-pressed=true] b::before{content:none}
.out .stile[aria-pressed=true] i{color:var(--ink-3)}
.tstyles .stile:focus,.tstyles .stile:focus i{color:var(--on-focus)}
.stsay{margin:0;flex:1;font-size:1.0625rem;font-weight:600;color:var(--ink)}
.stsay span{display:block;font-weight:400;font-size:1rem;color:var(--focus)}
.pill.apply{height:3rem;padding:0 1.5rem;font-size:1.0625rem;font-weight:700;background:var(--q-deep);border-color:var(--q-deep);color:var(--q-on-deep)}`;

const pct = (v, lo, hi) => (hi === lo ? 0 : ((v - lo) / (hi - lo)) * 100).toFixed(2);
const yearWord = (y, now) => (y >= now ? "now" : String(y));

// One slider: − , the track with its knob, +, what it says now, and the
// hidden field the form sends (a stop's place, or a year). THE KNOB IS THE
// ONE WHITE DISC ON THE TRACK and the track is lit up to it (the owner on the
// Bravia, 2026-11-15: the ring that marked the DJ's own stop read as the
// selection, "hard to tell what the active value is"); the DJ's own stop is
// a small ring before that stop's name instead. A year slider says its year
// under the knob, and shows the other end of the years as a small dot (the
// same "1990" under both ends of both sliders read as from and to being
// the same year).
function slider({ label, name, lo, hi, value, own, labels = null, now = 0, other = null }) {
  const says = labels ? labels[value] ?? "" : name === "years_to" ? yearWord(value, now) : String(value);
  const track = labels
    ? `<i class="slfill" style="width:${pct(value, lo, hi)}%"></i>` + labels.map((l, i) => `<i class="slstop" style="left:${pct(i, lo, hi)}%"></i>`).join("") +
      labels.map((l, i) => `<span class="sllab${i === 0 ? " first" : i === labels.length - 1 ? " last" : ""}${i === value ? " on" : ""}" style="left:${pct(i, lo, hi)}%">${i === own ? `<i class="ring" aria-hidden="true"></i>` : ""}${esc(l)}</span>`).join("")
    : `<i class="slfill"></i><i class="slother" style="left:${pct(other, lo, hi)}%"></i><span class="sllab on" data-at style="left:${pct(value, lo, hi)}%">${esc(says)}</span>`;
  return `
      <div class="trow" data-kind="${labels ? "stops" : "year"}" data-own="${own}"${labels ? ` data-labels="${esc(JSON.stringify(labels))}"` : ` data-now="${now}" data-by="${hi - lo > 30 ? 5 : 1}"`}>
        <span class="tk">${esc(label)}</span>
        <button type="button" class="step" data-step="-1" aria-label="${esc(label)}: down">−</button>
        <span class="sl" data-sl><i class="slbase"></i>${track}<i class="slknob" style="left:${pct(value, lo, hi)}%"></i></span>
        <button type="button" class="step" data-step="1" aria-label="${esc(label)}: up">+</button>
        <output class="tval${value !== own ? " ch" : ""}">${esc(says)}</output>
        <input type="hidden" name="${esc(name)}" value="${value}" data-min="${lo}" data-max="${hi}">
      </div>`;
}

// STYLES on the TV (arrivals-styles.js): the row on Tune, and the screen of
// tiles it opens. `d.value` { only } or { out } or null; `d.spans` the counts.
function stylesTv(d, djName, touch) {
  const how = d.value?.out ? "out" : "only", ids = d.value?.[how] ?? [];
  const row = `
      <div class="srow"><span class="tk">${esc(d.name)}</span><output class="tval${ids.length ? " ch" : ""}" data-st-row>${esc(stylesRow(d.value))}</output><button type="button" class="pill" data-st-open>Choose styles ›</button></div>`;
  const screen = `
    <section class="tstyles${how === "out" ? " out" : ""}" aria-label="Styles for ${esc(djName)}" data-names="${esc(JSON.stringify(STYLES.map((s) => s.name)))}" data-spans="${esc(JSON.stringify(d.spans ?? null))}">
      <input type="hidden" name="styles" value="${esc(ids.join(","))}"><input type="hidden" name="styles_how" value="${how}">
      <header class="thead"><button type="button" class="pill" data-st-back>${TV_I_BACK}Back</button><h1>Styles for ${esc(djName)}</h1><span class="gap"></span><button type="button" class="pill" data-st-all>All styles</button></header>
      <div class="stbar"><div class="stseg">${[["only", "Play only"], ["out", "Leave out"]].map(([v, w]) => `<button type="button" data-st-how="${v}" aria-pressed="${v === how}">${w}</button>`).join("")}</div><p data-st-hint></p></div>
      <div class="stgrid">${STYLES.map((s) => `<button type="button" class="stile" data-st="${s.id}" aria-pressed="${ids.includes(s.id)}"><b>${esc(s.name)}</b><i></i></button>`).join("")}</div>
      <footer class="tfoot"><p class="stsay" role="status" data-st-say></p><button type="button" class="pill apply" data-st-done>Done</button></footer>
    </section>`;
  return { row, screen, press: touch ? "Tap" : "Press" };
}
const STYLES_TV_JS = (press) => `
  /* STYLES: the tiles write the form's own fields; Apply sends them with the
     sliders. Back (the button, or the remote's, by the history) and Done both
     return to Tune with what is picked. */
  var st = main.querySelector(".tstyles");
  var stSync = function () {}, stReset = function () {};
  if (st) (function () {
    ${STYLES_JS}
    var names = JSON.parse(st.getAttribute("data-names")), spans = JSON.parse(st.getAttribute("data-spans"));
    var tiles = Array.prototype.slice.call(st.querySelectorAll("[data-st]")), fIds = st.querySelector('[name="styles"]'), fHow = st.querySelector('[name="styles_how"]');
    var opener = main.querySelector("[data-st-open]"), row = main.querySelector("[data-st-row]"), was = "";
    function on(el) { return el.getAttribute("aria-pressed") === "true"; }
    function span() { var i = main.querySelector('input[name="recent"]'); return ["month", "season", "year"][i ? Number(i.value) : 2]; }
    function bits() { return tiles.reduce(function (n, t, i) { return on(t) ? n | (1 << i) : n; }, 0); }
    stSync = function () {
      var how = fHow.value, sp = span(), tally = spans && spans[sp], say = stSay(names, tally, how, bits(), sp, spans && spans.year);
      st.classList.toggle("out", how === "out");
      Array.prototype.forEach.call(st.querySelectorAll("[data-st-how]"), function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-st-how") === how)); });
      tiles.forEach(function (t, i) { t.querySelector("i").textContent = how === "out" && on(t) ? "left out" : tally ? stCount(tally, "only", 1 << i).toLocaleString("en-US") : ""; });
      st.querySelector("[data-st-hint]").textContent = (how === "out" ? "${press} a style to leave it out" : "${press} the styles you want") +
        (tally ? " \u00b7 numbers are new albums, " + (sp === "month" ? "this month" : sp === "season" ? "the last three months" : "the last twelve months") : "");
      var p = st.querySelector("[data-st-say]"); p.textContent = say.line;
      if (say.warn) { var w = document.createElement("span"); w.textContent = say.warn; p.appendChild(w); }
      fIds.value = tiles.filter(on).map(function (t) { return t.getAttribute("data-st"); }).join(",");
      row.textContent = say.row; row.classList.toggle("ch", say.row !== "All styles");
    };
    stReset = function () { tiles.forEach(function (t) { t.setAttribute("aria-pressed", "false"); }); fHow.value = "only"; stSync(); };
    function show(open) {
      form.classList.toggle("picking", open);
      window.scrollTo(0, 0);
      if (open) { was = fHow.value + fIds.value; (tiles.filter(on)[0] || tiles[0]).focus(); }
      else (was !== fHow.value + fIds.value ? main.querySelector(".tfoot .apply[type=submit]") : opener).focus();
    }
    function leave() { if (history.state && history.state.styles) history.back(); else show(false); }
    window.addEventListener("popstate", function () { var open = !!(history.state && history.state.styles); if (open !== form.classList.contains("picking")) show(open); });
    if (history.state && history.state.styles) history.replaceState(null, "");
    main.addEventListener("click", function (ev) {
      var t = ev.target && ev.target.closest ? ev.target.closest("button") : null; if (!t) return;
      if (t === opener) { history.pushState({ styles: 1 }, ""); show(true); }
      else if (t.hasAttribute("data-st-back") || t.hasAttribute("data-st-done")) leave();
      else if (t.hasAttribute("data-st-all")) { tiles.forEach(function (x) { x.setAttribute("aria-pressed", "false"); }); stSync(); }
      else if (t.hasAttribute("data-st-how")) { fHow.value = t.getAttribute("data-st-how"); stSync(); }
      else if (t.hasAttribute("data-st")) { t.setAttribute("aria-pressed", String(!on(t))); stSync(); }
    });
    stSync();
  })();`;

// `dials` as tuning.js's tuneDials gives them; `action` the Tune route. The
// TV's Tune is only offered while that DJ plays, so it always applies (the
// route keeps the dials and says so when the DJ has stopped meanwhile).
export function renderTvTune({ base, room = null, dj, action, dials = [], runsLeft = 0, touch = false }) {
  const back = `${base}/tv${room ? `?room=${encodeURIComponent(room.slug)}` : ""}`;
  const styles = dials.find((d) => d.id === "styles"), stv = styles ? stylesTv(styles, dj.name, touch) : null;
  const rows = dials.map((d) => {
    if (d.id === "styles") return stv.row;
    if (d.id === "years") {
      const [lo, hi] = d.track, [a, b] = d.value;
      return slider({ label: "From the year", name: "years_from", lo, hi, value: a, own: lo, now: d.now, other: b }) +
        slider({ label: "To the year", name: "years_to", lo, hi, value: b, own: hi, now: d.now, other: a });
    }
    return slider({ label: d.name, name: d.id, lo: 0, hi: Math.max(1, d.labels.length - 1), value: d.value, own: d.ownAt, labels: d.labels });
  }).join("");
  // The year this form calls "now", for a form sent after New Year (tuning.js).
  const years = dials.find((d) => d.id === "years");
  const fine = runsLeft > 0 ? `Uses 1 of today's ${runsLeft} remaining DJ run${runsLeft === 1 ? "" : "s"}.`
    : "No DJ runs are left today: it is kept, and the next new songs follow it.";
  return `${HEAD(`Tune ${dj.name}, on the TV`, TUNE_CSS, touch)}
<main class="tvt">
  <form method="post" action="${esc(action)}">
    <input type="hidden" name="do" value="apply"><input type="hidden" name="back" value="tv"><input type="hidden" name="room" value="${esc(room?.slug ?? "")}">${years ? `<input type="hidden" name="years_now" value="${years.now}">` : ""}
    <header class="thead"><a class="pill" data-f="back" href="${esc(back)}">${TV_I_BACK}Back</a><h1>Tune ${esc(dj.name)}</h1><span class="gap"></span><button type="button" class="pill" data-reset>Reset</button></header>
    <p class="tsubl">${touch ? "Drag a slider, or tap − and +" : "Press − or + to move a slider"} · <i class="ring" aria-hidden="true"></i>marks ${esc(dj.name)}'s own · changes start after this song</p>
    <div class="tlist">${rows}
    </div>
    <footer class="tfoot"><p class="tfine">${esc(fine)}</p><button type="submit" class="pill apply">Apply after this song</button></footer>${stv ? stv.screen : ""}
  </form>
</main>
<script>
(function () {
  var main = document.querySelector("main.tvt"); if (!main) return;
  ${TV_ARROWS_JS}
  function rows() { return Array.prototype.slice.call(main.querySelectorAll(".trow")); }
  function field(row) { return row.querySelector("input[type=hidden]"); }
  function num(el, a) { return Number(el.getAttribute(a)); }
  function at(v, lo, hi) { return (hi === lo ? 0 : (v - lo) / (hi - lo) * 100).toFixed(2) + "%"; }
  function year(name) { var i = main.querySelector('input[name="' + name + '"]'); return i ? Number(i.value) : null; }
  function draw(row) {
    var inp = field(row), v = Number(inp.value), lo = num(inp, "data-min"), hi = num(inp, "data-max"), out = row.querySelector("output");
    var fill = row.querySelector(".slfill");
    row.querySelector(".slknob").style.left = at(v, lo, hi);
    out.classList.toggle("ch", v !== num(row, "data-own"));
    if (row.getAttribute("data-kind") === "stops") {
      var labels = []; try { labels = JSON.parse(row.getAttribute("data-labels") || "[]"); } catch (e) {}
      out.textContent = labels[v] || "";
      fill.style.width = at(v, lo, hi);
      Array.prototype.forEach.call(row.querySelectorAll(".sllab"), function (l, i) { l.classList.toggle("on", i === v); });
    } else {
      var word = inp.name === "years_to" && v >= num(row, "data-now") ? "now" : String(v);
      out.textContent = word;
      /* The year under the knob, the other end as a dot, the years between lit. */
      var a = year("years_from"), b = year("years_to"), lab = row.querySelector("[data-at]"), dot = row.querySelector(".slother");
      lab.textContent = word; lab.style.left = at(v, lo, hi);
      if (a !== null && b !== null) {
        dot.style.left = at(inp.name === "years_to" ? a : b, lo, hi);
        fill.style.left = at(a, lo, hi); fill.style.width = ((b - a) / ((hi - lo) || 1) * 100).toFixed(2) + "%";
      }
    }
  }
  /* The years keep their order: from never passes to. */
  function put(row, v) {
    var inp = field(row), lo = num(inp, "data-min"), hi = num(inp, "data-max");
    if (inp.name === "years_from") hi = Math.min(hi, year("years_to"));
    if (inp.name === "years_to") lo = Math.max(lo, year("years_from"));
    inp.value = String(Math.max(lo, Math.min(hi, Math.round(v))));
    rows().forEach(draw);${stv ? " stSync();" : ""}
  }
  main.addEventListener("click", function (ev) {
    var t = ev.target && ev.target.closest ? ev.target : null; if (!t) return;
    /* RESET puts every slider back on the DJ's own and sends nothing: Apply
       sends it (the review, 2026-11-16: Reset applied at once and used a
       DJ run, one press from Back). */
    if (t.closest("[data-reset]")) {
      rows().forEach(function (row) { field(row).value = String(num(row, "data-own")); });
      rows().forEach(draw);${stv ? " stReset();" : ""} return;
    }
    var b = t.closest("[data-step]");
    if (b) {
      /* A press is one stop or one year; five years where a DJ's years run
         past thirty, landing on the fives. */
      var row = b.parentNode, cur = Number(field(row).value), d = Number(b.getAttribute("data-step")), by = num(row, "data-by") || 1;
      put(row, by > 1 ? (d > 0 ? Math.floor(cur / by) * by + by : Math.ceil(cur / by) * by - by) : cur + d); return;
    }
    var sl = t.closest("[data-sl]");
    if (sl) {
      var r = sl.getBoundingClientRect(), inp = field(sl.parentNode), lo = num(inp, "data-min"), hi = num(inp, "data-max");
      put(sl.parentNode, lo + (ev.clientX - r.left) / (r.width || 1) * (hi - lo));
    }
  });
  var form = main.querySelector("form");
  var apply = main.querySelector(".pill.apply[type=submit]"), applyWords = apply ? apply.textContent : "";
  form.addEventListener("submit", function (ev) {
    if (form.getAttribute("data-sent")) { ev.preventDefault(); return; }
    form.setAttribute("data-sent", "1");
    if (apply) apply.textContent = "Sending\u2026";
  });
  window.addEventListener("pageshow", function (ev) { if (ev.persisted) { form.removeAttribute("data-sent"); if (apply) apply.textContent = applyWords; } });
  function home() { return ${stv ? 'form.classList.contains("picking") ? main.querySelector(".stile") : ' : ""}main.querySelector('.step[data-step="1"]') || main.querySelector("a.pill"); }
  document.addEventListener("keydown", function (ev) {
    var dir = TV_DIRS[ev.key]; if (!dir || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    var was = document.activeElement;
    setTimeout(function () { if (document.activeElement === was) tvMove(main, dir, home); }, 0);
  });
  rows().forEach(draw);${stv ? STYLES_TV_JS(stv.press) : ""}
  var el = home(); if (el) el.focus();
})();
</script>
${touchJs(touch)}</body>
</html>
`;
}

// THE PROGRAM NOTES ON THE TV (the owner, 2026-11-15, from About this song:
// "maybe have button for full program notes"). The whole page the DJ wrote,
// set for reading from the couch: the title and the DJ's opening, every stop
// with its words and its songs, and the closing parts. It scrolls as a page;
// Page up and Page down turn it with OK and go dim at either end. The song
// that plays is marked, and "To the song" goes to its stop. Back returns to
// the display. Its bar is FIXED, not sticky (tv.js says why).
const NOTES_CSS = `
html,body{height:auto;overflow:visible}
html{overflow-y:auto;overflow-x:hidden;scroll-padding:5.5rem 0 1rem}
main.tvn{box-sizing:border-box;min-height:100vh;padding:5rem 3rem 3rem}
.nhead{position:fixed;top:0;left:0;right:0;z-index:1;display:flex;align-items:center;gap:.75rem;padding:1.125rem 3rem .875rem;background:var(--ground)}
.nhead .gap{flex:1}
.nhead .nt{margin:0;font-size:1.125rem;font-weight:700;color:var(--ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.nbody{max-width:46rem}
.nk{margin:1rem 0 .375rem;font-size:.875rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#E08A62}
h1.n1{margin:0 0 .75rem;font-size:2.25rem;font-weight:800;line-height:1.12}
.nstand{margin:0 0 1.5rem;font-family:Newsreader,Georgia,serif;font-size:1.5rem;line-height:1.45;color:var(--ink)}
.nstop{padding:1.25rem 0 .5rem;border-top:.125rem solid var(--rule)}
.nlab{margin:0 0 .375rem;font-size:.8125rem;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--ink-3)}
.nlab .now{display:inline-block;margin-left:.625rem;padding:.125rem .5rem;border-radius:999px;background:var(--q-deep);color:var(--q-on-deep);letter-spacing:.04em}
h2.nh{margin:0 0 .75rem;font-size:1.5rem;font-weight:800;line-height:1.2}
.np{margin:0 0 1rem;font-family:Newsreader,Georgia,serif;font-size:1.3125rem;line-height:1.55;color:var(--ink)}
.nsongs{margin:0 0 1rem;padding:0;list-style:none;display:flex;flex-direction:column;gap:.25rem}
.nsongs li{font-size:1rem;color:var(--ink-3)}
.nsongs li b{font-weight:600;color:var(--ink-2)}
.nsongs li.on{color:var(--q-ink)}.nsongs li.on b{color:#FFFFFF}
.nend{margin:2rem 0 0;font-size:1rem;color:var(--ink-3)}
.nplay{display:inline-flex;align-items:center;gap:.5rem;font-weight:800}
.nplay svg{width:1.125rem;height:1.125rem}
.nhead form{margin:0}
.nsaid{margin:0 0 .75rem;padding:.625rem .875rem;border-radius:.75rem;border:.125rem solid var(--focus);color:var(--focus);font-size:1rem;line-height:1.35}
.ntop{display:flex;gap:1.375rem;align-items:flex-start;margin:0 0 .25rem}
.ntop img{width:11rem;height:11rem;border-radius:.625rem;object-fit:cover;flex:0 0 auto;background:var(--sleeve)}
.ntop .nk{margin-top:0}
.nmeta{margin:0 0 1rem;font-size:.9375rem;color:var(--ink-3)}`;

const proseOf = (blocks) => (Array.isArray(blocks) ? blocks : [])
  .map((b) => String(typeof b === "string" ? b : b?.text ?? "").trim()).filter(Boolean);

// `rec` the program's record; `uri` the song playing, to mark; `dj` the
// writer's name as the house knows it now. Opened from the Shelf (`from`
// "shelf"), its way back is the Shelf and **Play on the <room>** leads its bar
// (`play`: the Shelf's own Play route and the program's id); after Play the
// page stays, saying what happened (`said`) with the first stop marked.
// `meta` the Shelf's listing of it: its cover and length.
export function renderTvNotes({ base, room = null, rec, uri = "", dj = null, from = "dis", play = null, noPlay = null, said = "", meta = null, touch = false }) {
  const shelf = from === "shelf";
  const back = shelf ? `${base}/tv/shelf${room ? `?room=${encodeURIComponent(room.slug)}` : ""}`
    : `${base}/tv?${room ? `room=${encodeURIComponent(room.slug)}&` : ""}v=dis`;
  const labels = SHAPE_LABELS[rec?.shape] ?? SHAPE_LABELS.argument;
  const sections = Array.isArray(rec?.sections) ? rec.sections : [];
  const at = sections.findIndex((s) => (Array.isArray(s?.tracks) ? s.tracks : []).some((t) => t?.uri && t.uri === uri));
  const stop = (sec, i) => {
    const paras = proseOf(sec?.prose);
    const songs = (Array.isArray(sec?.tracks) ? sec.tracks : []).filter((t) => t?.title);
    if (!paras.length && !songs.length) return "";
    const label = [String(sec?.label ?? "").trim() || (paras.length ? `Part ${i + 1}` : ""), String(sec?.years ?? "").trim()].filter(Boolean).join(" · ");
    return `
    <section class="nstop" id="stop-${i + 1}">${label || i === at ? `
      <p class="nlab">${esc(label)}${i === at ? `<span class="now">Playing now</span>` : ""}</p>` : ""}${sec?.heading ? `
      <h2 class="nh">${esc(sec.heading)}</h2>` : ""}${paras.map((t) => `
      <p class="np">${esc(t)}</p>`).join("")}${songs.length ? `
      <ul class="nsongs" aria-label="The songs">${songs.map((t) => `<li${t.uri && t.uri === uri ? ' class="on"' : ""}><b>${esc(t.title)}</b>${t.artist ? ` · ${esc(t.artist)}` : ""}</li>`).join("")}</ul>` : ""}
    </section>`;
  };
  const closing = (blocks, title) => {
    const paras = proseOf(blocks);
    return paras.length ? `
    <section class="nstop">
      <h2 class="nh">${esc(title)}</h2>${paras.map((t) => `
      <p class="np">${esc(t)}</p>`).join("")}
    </section>` : "";
  };
  const title = String(rec?.title ?? "Program notes");
  const songsN = sections.reduce((n, sec) => n + (Array.isArray(sec?.tracks) ? sec.tracks.filter((t) => t?.title).length : 0), 0);
  const length = tvRuntime(meta?.runtime);
  const metaLine = [length, songsN ? `${songsN} song${songsN === 1 ? "" : "s"}` : ""].filter(Boolean).join(" · ");
  const cover = shelf && /^https:\/\//.test(String(meta?.image ?? "")) ? `<img src="${esc(meta.image)}" alt="" decoding="async">` : "";
  const PLAY_I = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" fill="currentColor"></path></svg>`;
  const playBtn = play && room ? `<form method="post" action="${esc(play.action)}"><input type="hidden" name="slug" value="${esc(play.slug)}">` +
    `<input type="hidden" name="device" value="${esc(room.name)}"><input type="hidden" name="back" value="tvnotes">` +
    `<button type="submit" class="pill nplay" data-f="play"${said ? "" : " data-home"}>${PLAY_I}${at >= 0 ? "Play from the start" : `Play on the ${esc(room.name)}`}</button></form>` : "";
  return `${HEAD(`${title}, on the TV`, NOTES_CSS, touch).replace("family=Archivo:wght@400;600;700;800&display=swap", "family=Archivo:wght@400;600;700;800&family=Newsreader:opsz,wght@6..72,400&display=swap")}
<main class="tvn">
  <header class="nhead" data-bar><a class="pill" data-f="back" href="${esc(back)}">${TV_I_BACK}${shelf ? "Shelf" : "Back"}</a>${playBtn}` +
    `${shelf ? "" : `<p class="nt">${esc(title)}</p>`}<span class="gap"></span>` +
    `${at >= 0 ? `<a class="pill" data-f="song" href="#stop-${at + 1}">To the song</a>` : ""}` +
    `<button type="button" class="pill" data-page="-1">Page up</button><button type="button" class="pill" data-page="1">Page down</button></header>
  <article class="nbody">${said ? `
    <p class="nsaid" role="status">${esc(said)}</p>` : ""}${noPlay ? `
    <p class="nmeta">${esc(noPlay)}</p>` : ""}${cover ? `
    <div class="ntop">${cover}<div>` : ""}
    <p class="nk">${esc([dj, labels.kind].filter(Boolean).join(" · "))}</p>
    <h1 class="n1">${esc(title)}</h1>${shelf && metaLine ? `
    <p class="nmeta">${esc(metaLine)}</p>` : ""}${cover ? `</div></div>` : ""}${rec?.thesis ? `
    <p class="nstand">${esc(rec.thesis)}</p>` : ""}${sections.map(stop).join("")}${closing(rec?.complications, labels.complications)}${closing(rec?.coda, labels.coda)}
    <p class="nend">The end of the notes.</p>
  </article>
</main>
<script>
(function () {
  var main = document.querySelector("main.tvn"); if (!main) return;
  var root = document.documentElement;
  ${TV_ARROWS_JS}
  function btn(d) { return main.querySelector('[data-page="' + d + '"]'); }
  function pages() {
    var y = window.pageYOffset || root.scrollTop || 0;
    btn(-1).disabled = y < 4;
    btn(1).disabled = y + window.innerHeight >= root.scrollHeight - 4;
    var a = document.activeElement;
    if (!a || a === document.body || a.disabled) { var n = !btn(1).disabled ? btn(1) : !btn(-1).disabled ? btn(-1) : main.querySelector("a.pill"); if (n) n.focus(); }
  }
  function turn(d) { tvTurn(main.querySelector(".nbody"), main.querySelector(".nhead"), d); setTimeout(pages, 300); }
  main.addEventListener("click", function (ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest("[data-page]") : null;
    if (b && !b.disabled) turn(Number(b.getAttribute("data-page")));
  });
  window.addEventListener("scroll", pages, { passive: true });
  window.addEventListener("resize", pages);
  function home() { return main.querySelector("[data-home]") || btn(1); }
  /* Play is sent once, and says it is on its way (the review, 2026-11-16:
     two quick OKs started the program twice). */
  main.addEventListener("submit", function (ev) {
    var f = ev.target, b = f && f.querySelector ? f.querySelector("button") : null;
    if (f.getAttribute("data-sent")) { ev.preventDefault(); return; }
    f.setAttribute("data-sent", "1");
    if (b) { b.setAttribute("data-was", b.lastChild ? b.lastChild.textContent : ""); if (b.lastChild) b.lastChild.textContent = "Starting\u2026"; }
  });
  window.addEventListener("pageshow", function (ev) {
    if (!ev.persisted) return;
    Array.prototype.forEach.call(main.querySelectorAll("form[data-sent]"), function (f) {
      f.removeAttribute("data-sent");
      var b = f.querySelector("button"); if (b && b.lastChild && b.hasAttribute("data-was")) b.lastChild.textContent = b.getAttribute("data-was");
    });
  });
  document.addEventListener("keydown", function (ev) {
    var dir = TV_DIRS[ev.key]; if (!dir || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    /* Up and down scroll the text; left and right move between the buttons. */
    if (dir === "up" || dir === "down") { tvScroll(dir === "down" ? 1 : -1, !!ev.repeat); ev.preventDefault(); return; }
    var was = document.activeElement;
    setTimeout(function () { if (document.activeElement === was) tvMove(main, dir, home); }, 0);
  });
  (main.querySelector("[data-home]") || btn(1)).focus(); pages();
})();
</script>
${touchJs(touch)}</body>
</html>
`;
}

// READ MORE (readmore.js; the owner's canvas "Read more on the TV",
// 2026-11-22). Two pages from About this song: the short list of the
// Guardian's pieces about the artist, and one piece, read as the program
// notes are read. Back from the piece is the list; back from the list is
// the song. Every piece says whose it is and where it lives.
const READ_CSS = `
html,body{height:auto;overflow:visible}
html{overflow-y:auto;overflow-x:hidden;scroll-padding:5.5rem 0 1rem}
main.tvr{box-sizing:border-box;min-height:100vh;padding:5.25rem 3rem 2rem}
.rhead{position:fixed;top:0;left:0;right:0;z-index:1;display:flex;align-items:center;gap:.875rem;padding:1.125rem 3rem .875rem;background:var(--ground)}
.rhead h1{margin:0;font-size:1.75rem;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.rhead .gap{flex:1}.rhead .rhint{margin:0;font-size:.9375rem;color:var(--ink-3);white-space:nowrap}
.rlbl{margin:.25rem 0 .625rem;font-size:.875rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--q-ink)}
.rlist{display:flex;flex-direction:column;gap:.5rem}
a.ritem{display:flex;align-items:center;gap:1.25rem;padding:.875rem 1.25rem;border-radius:.75rem;border:.125rem solid var(--raised);background:var(--raised);color:var(--ink);text-decoration:none}
.ritem .rk{flex:0 0 6.5rem;font-size:.8125rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--q-ink)}
.ritem .rw{flex:1;min-width:0;display:flex;flex-direction:column;gap:.1875rem}
.ritem .rt{font-size:1.25rem;font-weight:600;line-height:1.25}
.ritem .rm{font-size:.9375rem;color:var(--ink-2)}
.ritem .rgo{font-size:.9375rem;font-weight:600;color:var(--ink-2);white-space:nowrap}
.rfoot{margin:1.25rem 0 0;font-size:.875rem;color:var(--ink-3)}
.rlist+.rlbl,.rlist+.rfoot+.rlbl{margin-top:1.5rem}
.rlist+.rask,.rlist+.rwait{margin-top:1.25rem}
.tvr a.ritem:focus{scroll-margin:7rem 0 2rem}
.rchips{display:flex;flex-wrap:wrap;gap:.75rem;margin:0 0 1rem}
.rchip b{font-weight:800;margin-left:.25rem}
.rchip.on{background:var(--q-deep);border-color:var(--q-deep);color:var(--q-on-deep)}
.rnote{margin:0 0 1rem;font-size:1.0625rem;color:var(--ink-2)}
.ritem.rart .rta{font-size:1.5rem;font-weight:800}
.ritem.rweb{background:transparent;border-color:var(--rule)}
.rwait{margin:0;font-size:1.125rem;line-height:1.45;color:var(--ink-2)}
.rsaid{margin:0 0 1rem;padding:.625rem .875rem;border-radius:.75rem;border:.125rem solid var(--focus);color:var(--focus);font-size:1rem;line-height:1.35}
.rask{margin:0;display:flex;align-items:center;gap:1rem;flex-wrap:wrap}
.rask .rhint{font-size:.9375rem;color:var(--ink-3)}
.rcode{display:flex;align-items:center;justify-content:center;gap:4rem;min-height:calc(100vh - 9rem)}
.rqr{flex:0 0 auto;width:20rem;height:20rem;border-radius:1rem;overflow:hidden;background:#fff}
.rqr svg{display:block;width:100%;height:100%}
.rcw{max-width:32rem}
.rct{margin:0 0 1rem;font-size:1.875rem;font-weight:800;line-height:1.2}
.rcp{margin:0;font-size:1.25rem;line-height:1.5;color:var(--ink-2)}
.rwho{margin:0 0 1.375rem;max-width:54rem;font-family:Newsreader,Georgia,serif;font-size:1.3125rem;line-height:1.4;color:var(--ink)}
.rwait+.rfoot{margin-top:.5rem}`;

// `song` and `songQ` (its query words) ride every link, so the list stays
// the one for the song it was opened from. `find` is where the song stands
// with the curator's web search (readfind.js): its pieces, each opening as a
// code for a phone; a search waiting; or the button that asks. Under the
// song's own pieces come those another song's search found about its artist
// (`also`), each under the song it is kept with; and FIND MORE (2026-12-08),
// one more search for a song that has pieces.
export function renderTvRead({ base, room = null, name = "", items = [], song = null, songQ = "", find = null, said = "", touch = false }) {
  const rq = room ? `room=${encodeURIComponent(room.slug)}&` : "";
  const back = `${base}/tv?${rq}v=dis`;
  const at = `${base}/tv/read?${rq}${songQ || `a=${encodeURIComponent(name)}`}`;
  let n = 0;
  const f = (extra = "") => `data-f="r${n}"${n++ === 0 ? " data-home" : ""}${extra}`;
  const row = (it) => `
    <a class="ritem" ${f()} href="${esc(`${at}&id=${encodeURIComponent(it.id)}`)}">` +
    `<span class="rk">${esc(it.kind)}</span><span class="rw"><span class="rt">${esc(it.title)}</span>` +
    `<span class="rm">${esc(["The Guardian", it.year, it.min ? `${it.min} min` : ""].filter(Boolean).join(" · "))}</span></span><span class="rgo">Read ›</span></a>`;
  const web = (it, i) => `
    <a class="ritem rweb" ${f()} href="${esc(`${at}&s=${encodeURIComponent(it.slug ?? find.slug)}&x=${it.ix ?? i}`)}">` +
    `<span class="rk">${esc(it.kind)}</span><span class="rw"><span class="rt">${esc(it.title)}</span>` +
    `<span class="rm">${esc(it.line)}</span></span><span class="rgo">Phone ›</span></a>`;
  const guardian = items.length ? `
  <p class="rlbl">Read here on the TV</p>
  <div class="rlist">${items.map(row).join("")}
  </div>` : "";
  const pieces = [...(find?.state === "found" ? find.items ?? [] : []), ...(find?.also ?? [])];
  const found = pieces.length ? `
  <p class="rlbl">On other sites · opens on your phone</p>
  <div class="rlist">${pieces.map(web).join("")}
  </div>` : "";
  const lbl = pieces.length ? "" : `
  <p class="rlbl">On other sites</p>`;
  const form = (label, hint) => `${lbl}
  <form class="rask" method="post" action="${esc(base)}/readfind"><input type="hidden" name="t" value="${esc(song.title)}">` +
    `<input type="hidden" name="a" value="${esc(song.artist)}"><input type="hidden" name="al" value="${esc(song.album ?? "")}">` +
    `<input type="hidden" name="room" value="${esc(room?.slug ?? "")}">` +
    `<button type="submit" class="pill" ${f()}>${label}</button>` +
    `<span class="rhint">${hint}</span></form>`;
  const asked = find?.state === "asked" ? `${lbl}
  <p class="rwait" data-wait>The curator is searching the web for ${esc(song?.title ? `“${song.title}”` : name)}. A few minutes: this page looks again by itself.</p>`
    : find?.state === "found" && find.more === "asked" ? `
  <p class="rwait" data-wait>The curator is searching for more about ${esc(song?.title ? `“${song.title}”` : name)}. A few minutes: this page looks again by itself.</p>` : "";
  const none = find?.state === "none" ? `
  <p class="rfoot">The curator searched the web for this song and found nothing more worth listing.</p>`
    : find?.state === "found" && find.more === "all" ? `
  <p class="rfoot">That is all the curator found for this song.</p>`
    : find?.state === "found" && find.more === "full" ? `
  <p class="rfoot">Fifteen pieces is the most a song holds.</p>` : "";
  const ask = find?.state === "ask" && song?.title ? form("Find articles and interviews", "The curator searches the web for this song. It takes a few minutes, once.")
    : find?.state === "found" && find.more === "ask" && song?.title ? form("Find more", "The curator looks for what is left about the album and the artist. A few minutes.") : "";
  return `${HEAD(`Read more about ${name}, on the TV`, READ_CSS, touch)}
<main class="tvr">
  <header class="rhead"><a class="pill" data-f="back" href="${esc(back)}">${TV_I_BACK}Back</a><h1>Read more about ${esc(name)}</h1><span class="gap"></span>` +
    `${touch ? "" : `<p class="rhint">Up and down to choose · OK to open</p>`}</header>${said ? `
  <p class="rsaid" role="status">${esc(said)}</p>` : ""}${guardian}${found}${asked}${ask}${none}${items.length ? `
  <p class="rfoot">Guardian articles courtesy of Guardian News &amp; Media Ltd. The music keeps playing while you read.</p>` : ""}
</main>
<script>
(function () {
  var main = document.querySelector("main.tvr"); if (!main) return;
  ${TV_ARROWS_JS}
  function home() { return main.querySelector("[data-home]") || main.querySelector("a.pill"); }
  document.addEventListener("keydown", function (ev) {
    var dir = TV_DIRS[ev.key]; if (!dir || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    var was = document.activeElement;
    setTimeout(function () { if (document.activeElement === was) tvMove(main, dir, home); }, 0);
  });
  var form = main.querySelector("form.rask");
  if (form) form.addEventListener("submit", function (ev) {
    if (form.getAttribute("data-sent")) { ev.preventDefault(); return; }
    form.setAttribute("data-sent", "1"); form.querySelector("button").textContent = "Asking…";
  });
  /* A search is waiting: the page asks for itself again each minute, without
     the answer's words, until the pieces are here. */
  if (main.querySelector("[data-wait]")) setTimeout(function () { location.replace(location.href.replace(/&fc=[a-z-]+/, "")); }, 60000);
  var el = home(); if (el) el.focus();
})();
</script>
${touchJs(touch)}</body>
</html>
`;
}

// ABOUT THE ARTIST (readfind.js, its note; the canvas "About the artist", A;
// the owner, 2026-12-30: "build the About Fine row and artist screen"). One
// screen an artist, the same from any of their songs: who this is (the
// house's story of the act from Wikipedia or Last.fm, cut to an opening,
// else the curator's own two or three sentences, each under whose words they
// are), every piece held about them, and the artist's own search. `song` and
// `songQ` ride every link, as on Read more: the search is filed under the
// song the screen was opened from. `art` is artistState's answer; `until`
// the day a resting search may be asked again, in words.
const STORY_MAX = 600;
const opening = (text) => {
  const t = String(text ?? "").replace(/\s+/g, " ").trim();
  if (t.length <= STORY_MAX) return t;
  const cut = t.slice(0, STORY_MAX), end = cut.lastIndexOf(". ");
  return end > STORY_MAX * 0.4 ? cut.slice(0, end + 1) : `${cut.replace(/\s+\S*$/, "")}…`;
};
const listed = (names) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0] ?? "");
export function renderTvArtist({ base, room = null, name = "", items = [], song = null, songQ = "", art = null, story = null, until = "", said = "", touch = false }) {
  const rq = room ? `room=${encodeURIComponent(room.slug)}&` : "";
  // Back is the menu the screen was opened from (`v=more`, tv.js), on the
  // artist's row; the song's own screen when the song has changed since.
  const back = `${base}/tv?${rq}v=more`;
  const at = `${base}/tv/artist?${rq}${songQ || `a=${encodeURIComponent(name)}`}`;
  let n = 0;
  const f = (extra = "") => `data-f="r${n}"${n++ === 0 ? " data-home" : ""}${extra}`;
  const row = (it) => `
    <a class="ritem" ${f()} href="${esc(`${at}&id=${encodeURIComponent(it.id)}`)}">` +
    `<span class="rk">${esc(it.kind)}</span><span class="rw"><span class="rt">${esc(it.title)}</span>` +
    `<span class="rm">${esc(["The Guardian", it.year, it.min ? `${it.min} min` : ""].filter(Boolean).join(" · "))}</span></span><span class="rgo">Read ›</span></a>`;
  const web = (it) => `
    <a class="ritem rweb" ${f()} href="${esc(`${at}&s=${encodeURIComponent(it.slug)}&x=${it.ix}`)}">` +
    `<span class="rk">${esc(it.kind)}</span><span class="rw"><span class="rt">${esc(it.title)}</span>` +
    `<span class="rm">${esc(it.line)}</span></span><span class="rgo">Phone ›</span></a>`;
  const pieces = art?.pieces ?? [], held = items.length + pieces.length;
  const who = story?.text ? `
  <p class="rlbl">${esc(`About ${story.name || name}, from ${story.from === "wikipedia" ? "Wikipedia" : "Last.fm, written by its listeners"}`)}</p>
  <p class="rwho">${esc(opening(story.text))}</p>` : art?.who?.text ? `
  <p class="rlbl">${esc(`Who this is · the curator’s words${art.who.sources?.length ? `, from ${listed(art.who.sources)}` : ""}`)}</p>
  <p class="rwho">${esc(art.who.text)}</p>` : "";
  const guardian = items.length ? `
  <p class="rlbl">Read here on the TV</p>
  <div class="rlist">${items.map(row).join("")}
  </div>` : "";
  const found = pieces.length ? `
  <p class="rlbl">To read · opens on your phone</p>
  <div class="rlist">${pieces.map(web).join("")}
  </div>` : "";
  const state = art?.state ?? "none";
  const tail = state === "ask" && song?.title ? `
  <form class="rask" method="post" action="${esc(base)}/readfind"><input type="hidden" name="t" value="${esc(song.title)}">` +
    `<input type="hidden" name="a" value="${esc(song.artist)}"><input type="hidden" name="al" value="${esc(song.album ?? "")}">` +
    `<input type="hidden" name="room" value="${esc(room?.slug ?? "")}"><input type="hidden" name="scope" value="artist">` +
    `<button type="submit" class="pill" ${f()}>${esc(held ? `Find more about ${name}` : `Find articles about ${name}`)}</button>` +
    `<span class="rhint">The curator searches by name, albums and label. A few minutes.</span></form>`
    : state === "asked" ? `
  <p class="rwait" data-wait>${esc(`The curator is searching ${held ? "for more about" : "the web for"} ${name}. A few minutes: this page looks again by itself.`)}</p>`
    : state === "rest" ? `
  <p class="rwait">${esc(held ? `The curator looked again and found nothing new. That is all there is about ${name} for now: ${held} piece${held === 1 ? "" : "s"}.`
    : `The curator searched the web and found nothing worth listing about ${name}.`)}</p>${until ? `
  <p class="rfoot">${esc(`You can ask again from ${until}.`)}</p>` : ""}`
    : !held && !who ? `
  <p class="rfoot">${esc(`Nothing to read about ${name} yet.`)}</p>` : "";
  return `${HEAD(`About ${name}, on the TV`, READ_CSS, touch).replace("family=Archivo:wght@400;600;700;800&display=swap", "family=Archivo:wght@400;600;700;800&family=Newsreader:opsz,wght@6..72,400&display=swap")}
<main class="tvr">
  <header class="rhead"><a class="pill" data-f="back" href="${esc(back)}">${TV_I_BACK}Back</a><h1>${esc(`About ${name}`)}</h1><span class="gap"></span>` +
    `${touch ? "" : `<p class="rhint">Up and down to choose · OK to open</p>`}</header>${said ? `
  <p class="rsaid" role="status">${esc(said)}</p>` : ""}${who}${guardian}${found}${tail}${items.length ? `
  <p class="rfoot">Guardian articles courtesy of Guardian News &amp; Media Ltd. The music keeps playing while you read.</p>` : ""}
</main>
<script>
(function () {
  var main = document.querySelector("main.tvr"); if (!main) return;
  ${TV_ARROWS_JS}
  function home() { return main.querySelector("[data-home]") || main.querySelector("a.pill"); }
  document.addEventListener("keydown", function (ev) {
    var dir = TV_DIRS[ev.key]; if (!dir || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    var was = document.activeElement;
    setTimeout(function () { if (document.activeElement === was) tvMove(main, dir, home); }, 0);
  });
  var form = main.querySelector("form.rask");
  if (form) form.addEventListener("submit", function (ev) {
    if (form.getAttribute("data-sent")) { ev.preventDefault(); return; }
    form.setAttribute("data-sent", "1"); form.querySelector("button").textContent = "Asking…";
  });
  /* A search is waiting: the page asks for itself again each minute, without
     the answer's words, until the pieces are here. */
  if (main.querySelector("[data-wait]")) setTimeout(function () { location.replace(location.href.replace(/&fc=[a-z-]+/, "")); }, 60000);
  var el = home(); if (el) el.focus();
  /* Opened on its first row, it shows from its top: who this is leads. */
  window.scrollTo(0, 0);
})();
</script>
${touchJs(touch)}</body>
</html>
`;
}

// ALL THE READING, ON THE TV, BY DJ (readindex.js; the canvas "Reading by
// DJ", its TV row): the phone's list, read only. The DJ chips across the top,
// one row per artist; an artist opens to its pieces. A Guardian piece is read
// on the TV, a piece on another site opens as a code for a phone; both come
// back to the artist. No search (the remote has no keyboard), no keep or
// remove: those are the phone's.
const TVR_JS = (main, touch = false) => `
<script>
(function () {
  var main = document.querySelector("${main}"); if (!main) return;
  ${TV_ARROWS_JS}
  function home() { return main.querySelector("[data-home]") || main.querySelector("a.pill"); }
  document.addEventListener("keydown", function (ev) {
    var dir = TV_DIRS[ev.key]; if (!dir || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    var was = document.activeElement;
    setTimeout(function () { if (document.activeElement === was) tvMove(main, dir, home); }, 0);
  });
  /* Back from what a row opened: that row, so a long list is not walked again. */
  var el = null, k = null, page = main.getAttribute("data-page") || "";
  try { k = sessionStorage.getItem("tv:reading"); sessionStorage.removeItem("tv:reading"); } catch (e) {}
  if (k && k.indexOf(page + "|") === 0) { var f = k.slice(page.length + 1); el = main.querySelector('[data-f="' + f.replace(/["\\\\]/g, "") + '"]'); }
  main.addEventListener("click", function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest("a.ritem") : null;
    if (a) { try { sessionStorage.setItem("tv:reading", page + "|" + a.getAttribute("data-f")); } catch (e) {} }
  });
  el = el || home(); if (el) el.focus();
})();
</script>
${touchJs(touch)}</body>
</html>
`;

export function renderTvReading({ base, room = null, dj = "", view = null, n = 0, unreadable = false, djName = (k) => k, touch = false }) {
  const rq = room ? `room=${encodeURIComponent(room.slug)}` : "";
  const at = (o) => `${base}/tv/reading?${[rq, ...Object.entries(o).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v)}`)].filter(Boolean).join("&")}`;
  const back = `${base}/tv/shelf${room ? `?room=${encodeURIComponent(room.slug)}` : ""}`;
  const chip = (key, label, count) => `<a class="pill rchip${key === dj ? " on" : ""}" data-f="c:${esc(key || "all")}" href="${esc(at({ dj: key }))}"${key === dj ? ` aria-current="page"` : ""}>${esc(label)} <b>${count}</b></a>`;
  const note = dj === "none" ? "Songs the house can't tie to a DJ: an album, the Spotify app or Talk." : dj ? `Artists ${djName(dj)} played, with something to read. Newest first.` : "Every artist with something to read, newest first.";
  const rows = (view?.artists ?? []).map((a, i) => `
    <a class="ritem rart" data-f="a:${esc(a.key)}"${i === 0 ? " data-home" : ""} href="${esc(at({ dj, a: a.key }))}"><span class="rw"><span class="rt rta">${esc(a.name)}</span>` +
    `<span class="rm">${esc([a.summary, a.sub].filter(Boolean).join(" · "))}</span></span><span class="rgo">Open ›</span></a>`).join("");
  return `${HEAD("Reading, on the TV", READ_CSS, touch)}
<main class="tvr" data-page="list:${esc(dj)}">
  <header class="rhead"><a class="pill" data-f="back" href="${esc(back)}">${TV_I_BACK}Shelf</a><h1>Reading</h1><span class="gap"></span>` +
    `${touch ? "" : `<p class="rhint">Left and right: the DJs · Down: their artists · OK to open</p>`}</header>${n && view ? `
  <nav class="rchips" aria-label="DJs">${chip("", "All", view.all)}${view.chips.map((c) => chip(c.key, djName(c.key), c.n)).join("")}${view.none ? chip("none", "Not from a DJ", view.none) : ""}</nav>
  <p class="rnote">${esc(note)}</p>
  <div class="rlist">${rows}
  </div>
  <p class="rfoot">To search, keep or remove pieces, use the Shelf's Reading on the phone.</p>` : unreadable ? `
  <p class="rfoot" role="status">The reading could not be read just now. Try again in a moment.</p>` : `
  <p class="rfoot">Nothing to read yet. Pieces about the artists this house plays are kept here as they are found; a search is asked for from About this song.</p>`}
</main>${TVR_JS("main.tvr", touch)}`;
}

export function renderTvReadingArtist({ base, room = null, dj = "", artist, djName = (k) => k, touch = false }) {
  const rq = room ? `room=${encodeURIComponent(room.slug)}&` : "";
  const scope = dj === "none" ? "Not from a DJ" : dj ? djName(dj) : "All";
  const back = `${base}/tv/reading?${rq}${dj ? `dj=${encodeURIComponent(dj)}` : ""}`.replace(/[?&]$/, "");
  let i = 0;
  const row = (it) => {
    const g = (it.from ?? it.source) === "guardian";
    return `
    <a class="ritem${g ? "" : " rweb"}" data-f="p:${i}"${i++ === 0 ? " data-home" : ""} href="${esc(`${base}/tv/read?${rq}from=reading${dj ? `&rd=${encodeURIComponent(dj)}` : ""}&ra=${encodeURIComponent(artist.key)}&k=${encodeURIComponent(it.pk)}`)}">` +
      `<span class="rk">${esc(it.kind ?? "")}</span><span class="rw"><span class="rt">${esc(it.title)}</span><span class="rm">${esc(it.line)}</span></span>` +
      `<span class="rgo">${g ? "Read ›" : "Phone ›"}</span></a>`;
  };
  const label = (b) => (b.source === "web" ? `${b.song || "A song"} · your search · opens on your phone` : b.source === "guardian" ? "The Guardian · read here" : "Kept");
  const played = artist.djs.length ? `Played by ${artist.djs.map(djName).join(" and ")}.` : "Not from a DJ: an album, the Spotify app or Talk.";
  return `${HEAD(`${artist.name}, on the TV`, READ_CSS, touch)}
<main class="tvr" data-page="artist:${esc(artist.key)}">
  <header class="rhead"><a class="pill" data-f="back" href="${esc(back)}">${TV_I_BACK}${esc(scope)}</a><h1>${esc(artist.name)}</h1><span class="gap"></span>` +
    `${touch ? "" : `<p class="rhint">Up and down to choose · OK to open</p>`}</header>
  <p class="rnote">${esc(played)}</p>${artist.blocks.map((b) => `
  <p class="rlbl">${esc(label(b))}</p>
  <div class="rlist">${b.items.map(row).join("")}
  </div>`).join("")}
</main>${TVR_JS("main.tvr", touch)}`;
}

// A PIECE ON ANOTHER SITE, AS A CODE (qr.js): the TV app opens the house's
// own pages only, so a phone's camera opens the piece.
export function renderTvCode({ back, item, line = "", svg = "", touch = false }) {
  let host = "";
  try { host = new URL(item.url).hostname.replace(/^www\./, ""); } catch { host = ""; }
  return `${HEAD(`${item.title}, on your phone`, READ_CSS, touch)}
<main class="tvr">
  <header class="rhead"><a class="pill" data-f="back" data-home href="${esc(back)}">${TV_I_BACK}Back</a><h1>Read it on your phone</h1></header>
  <div class="rcode">${svg ? `<div class="rqr">${svg}</div>` : ""}
    <div class="rcw"><p class="rlbl">${esc(line)}</p>
      <p class="rct">${esc(item.title)}</p>
      <p class="rcp">${svg ? "Point your phone's camera at the code. The piece opens on its own site, in your phone's browser."
        : "This piece's address is too long for a code. It is in About this song on the phone."}</p>
      <p class="rfoot">${esc(host)}${item.paywalled ? " · this site may ask for a subscription" : ""}</p>${touch && host && /^https?:\/\//i.test(item.url) ? `
      <p class="tabways"><a class="pill" href="${esc(item.url)}" target="_blank" rel="noopener">Open it here</a></p>` : ""}</div>
  </div>
</main>
<script>
(function () {
  var main = document.querySelector("main.tvr"); if (!main) return;
  var b = main.querySelector("[data-home]"); if (b) b.focus();
})();
</script>
${touchJs(touch)}</body>
</html>
`;
}

export function renderTvPiece({ back, piece, touch = false }) {
  const line = ["The Guardian", piece.by, piece.year, piece.min ? `${piece.min} min` : ""].filter(Boolean).join(" · ");
  return `${HEAD(`${piece.title}, on the TV`, NOTES_CSS, touch).replace("family=Archivo:wght@400;600;700;800&display=swap", "family=Archivo:wght@400;600;700;800&family=Newsreader:opsz,wght@6..72,400&display=swap")}
<main class="tvn">
  <header class="nhead" data-bar><a class="pill" data-f="back" href="${esc(back)}">${TV_I_BACK}Back</a>` +
    `<p class="nt">${esc(line)}</p><span class="gap"></span>` +
    `<button type="button" class="pill" data-page="-1">Page up</button><button type="button" class="pill" data-page="1" data-home>Page down</button></header>
  <article class="nbody">
    <p class="nk">${esc(piece.kind || "From the Guardian")}</p>
    <h1 class="n1">${esc(piece.title)}</h1>${piece.stand ? `
    <p class="nstand">${esc(piece.stand)}</p>` : ""}${piece.body.map((b) => b.h ? `
    <h2 class="nh">${esc(b.h)}</h2>` : `
    <p class="np">${esc(b.p)}</p>`).join("")}
    <p class="nend">Courtesy of Guardian News &amp; Media Ltd. Read it on the Guardian: ${esc(piece.url.replace(/^https:\/\/www\./, ""))}</p>
  </article>
</main>
<script>
(function () {
  var main = document.querySelector("main.tvn"); if (!main) return;
  var root = document.documentElement;
  ${TV_ARROWS_JS}
  function btn(d) { return main.querySelector('[data-page="' + d + '"]'); }
  function pages() {
    var y = window.pageYOffset || root.scrollTop || 0;
    btn(-1).disabled = y < 4;
    btn(1).disabled = y + window.innerHeight >= root.scrollHeight - 4;
    var a = document.activeElement;
    if (!a || a === document.body || a.disabled) { var n = !btn(1).disabled ? btn(1) : !btn(-1).disabled ? btn(-1) : main.querySelector("a.pill"); if (n) n.focus(); }
  }
  function turn(d) { tvTurn(main.querySelector(".nbody"), main.querySelector(".nhead"), d); setTimeout(pages, 300); }
  main.addEventListener("click", function (ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest("[data-page]") : null;
    if (b && !b.disabled) turn(Number(b.getAttribute("data-page")));
  });
  window.addEventListener("scroll", pages, { passive: true });
  window.addEventListener("resize", pages);
  function home() { return btn(1); }
  document.addEventListener("keydown", function (ev) {
    var dir = TV_DIRS[ev.key]; if (!dir || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    if (dir === "up" || dir === "down") { tvScroll(dir === "down" ? 1 : -1, !!ev.repeat); ev.preventDefault(); return; }
    var was = document.activeElement;
    setTimeout(function () { if (document.activeElement === was) tvMove(main, dir, home); }, 0);
  });
  btn(1).focus(); pages();
})();
</script>
${touchJs(touch)}</body>
</html>
`;
}

// THE DJS ON THE TV (tvdj.js; the owner's canvas "fmwax on the TV, the DJs",
// 2026-11-16; redrawn that evening, boards 6 and 8, the owner: "1. A 2. yes").
// The list: every DJ as their own sleeve (art/covers, the cover their
// playlist wears in Spotify and WiiM Home, served by …/tv/face/<dj>.jpg), in
// three groups. A DJ's screen ALWAYS FITS the screen (the owner's photo: the
// last asks pushed the steering row off it): the ideas and the last asks are
// rows of one line, a fixed number of each, and nothing on it grows. The
// settings are buttons, remembered for that DJ on this TV in a cookie the
// page's script writes; the Guide key's voice search goes to the DJ whose
// screen is open. Every press is a form to the house; the answer shows on the
// TV page.
const DJ_CSS = `
main.tvd{box-sizing:border-box;width:100vw;padding:1.125rem 1.75rem 1.25rem;display:flex;flex-direction:column;gap:.75rem}
main.tvd.one{height:100vh;overflow:hidden}
.dhead{display:flex;align-items:center;gap:.875rem;flex:0 0 auto;min-height:3.5rem}
.dhead h1{margin:0;font-size:1.75rem;font-weight:800}
.dhead .gap{flex:1}
.dnote{margin:0;font-size:1rem;color:var(--ink-3)}.dnote b{color:var(--ink)}
.glabel{margin:0;font-size:.8125rem;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--ink-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dgrid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:.5rem .625rem}
.tvd.list{--tw:calc((100vw - 3.5rem - 1.25rem - 3.125rem) / 6);gap:.625rem}
.tvd.list .dhead{min-height:0}
.dband{box-sizing:border-box;border:.125rem solid var(--rule);border-radius:.875rem;padding:.5rem;background:var(--raised);min-width:0}
.dband .glabel{margin:0 0 .3125rem .25rem}
.dband .dgrid{grid-template-columns:repeat(var(--n),var(--tw));gap:.625rem}
.dpair{display:flex;gap:.75rem;align-items:stretch}
.dtile{box-sizing:border-box;display:flex;flex-direction:column;gap:.375rem;padding:.25rem;border-radius:.75rem;border:.125rem solid transparent;color:var(--ink);text-decoration:none;min-width:0}
.dtile.on{border-color:var(--q-ink)}
.sleeve{position:relative;display:block;width:100%;padding-top:100%;border-radius:.5rem;overflow:hidden}
.sleeve .sn{position:absolute;left:.625rem;right:.625rem;bottom:.625rem;font-family:Georgia,serif;font-size:1.25rem;font-weight:700;line-height:1.05}
.sleeve img{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;display:block}
.sleeve.mini{width:3.5rem;height:3.5rem;padding-top:0;flex:0 0 auto}
.sleeve.mini .sn{display:none}
.dwhat{display:flex;align-items:center;gap:.3125rem;padding:0 .125rem;font-size:.875rem;font-weight:600;color:var(--ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dwhat svg{width:.8125rem;height:.8125rem;flex:0 0 auto}
.dtile.on .dwhat{color:var(--q-ink);font-weight:700}
.dtile:focus .dwhat{color:#131417}
.who{display:flex;flex-direction:column;gap:.125rem;min-width:0}
.who h1{line-height:1.1}
.who p{margin:0;font-size:.875rem;color:var(--ink-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.status{margin:0;display:inline-flex;align-items:center;gap:.375rem;padding:.375rem .75rem;border-radius:999px;background:var(--raised);border:.125rem solid var(--rule);font-size:.875rem;color:var(--ink-2);white-space:nowrap;max-width:22rem;overflow:hidden;text-overflow:ellipsis}
.status.on{background:var(--q-deep);border-color:var(--q-deep);color:var(--q-on-deep);font-weight:700}
.status svg{width:.875rem;height:.875rem;flex:0 0 auto}
.body{display:grid;grid-template-columns:minmax(0,1fr) 18.75rem;gap:1.125rem;flex:1 1 auto;min-height:0;overflow:hidden}
.body.two{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:auto minmax(0,1fr);row-gap:.5rem}
.col{display:flex;flex-direction:column;gap:.375rem;min-width:0;min-height:0;overflow:hidden}
.sayit{display:flex;align-items:center;gap:.625rem;margin:0 0 .125rem;min-height:2rem;font-size:1rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:0 0 auto}
.body.two .sayit{grid-column:1/-1}
.sayit .mic{width:2rem;height:2rem;border-radius:50%;background:var(--q-deep);color:var(--q-on-deep);display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto}
.sayit .mic svg{width:1.0625rem;height:1.0625rem}
.sayit span.ex{color:var(--ink-2)}
.lrow{display:flex;align-items:center;gap:.625rem;min-height:2rem;flex:0 0 auto}
.lrow .glabel{flex:1 1 auto}
.lrow.gap{margin-top:.375rem}
.col form{margin:0;flex:0 0 auto}
.idea{box-sizing:border-box;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;width:100%;min-height:4.5rem;max-height:4.5rem;padding:.625rem 1rem;border-radius:.875rem;border:.125rem solid var(--rule);background:var(--raised);color:var(--ink);font:inherit;font-size:1.125rem;font-weight:700;line-height:1.3;text-align:left;overflow:hidden;cursor:pointer}
.col form{margin:0;flex:0 0 auto}
.body.one{grid-template-columns:minmax(0,1fr)}
.ideas3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.75rem}
.ideas3 .idea{min-height:6rem;max-height:6rem;-webkit-line-clamp:3}
.alt{box-sizing:border-box;height:2rem;padding:0 .875rem;border-radius:999px;border:.125rem solid var(--q-ink);background:transparent;color:var(--q-ink);font:inherit;font-size:.875rem;font-weight:700;white-space:nowrap;cursor:pointer}
.big{box-sizing:border-box;width:100%;display:flex;flex-direction:column;align-items:flex-start;gap:.25rem;padding:.75rem 1rem;border-radius:.875rem;border:.125rem solid var(--rule);background:var(--raised);color:var(--ink);font:inherit;text-align:left;cursor:pointer}
.big b{font-size:1.25rem;font-weight:800}
.big span{font-size:.875rem;color:var(--ink-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.big:focus span{color:#3A2E0E}
.bigs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.75rem;flex:0 0 auto}
.bigs form{margin:0;display:flex}
.sets{display:flex;flex-direction:column;gap:.25rem;padding:.75rem;border-radius:.875rem;background:var(--raised);border:.125rem solid var(--rule);min-width:0;align-self:start}
.sets p.sl{margin:.25rem 0 0;font-size:.8125rem;font-weight:600}
.seg{display:flex;gap:.375rem}
.seg button{flex:1;height:2.25rem;padding:0 .25rem;border-radius:999px;border:.125rem solid var(--rule);background:transparent;color:var(--ink);font:inherit;font-size:.8125rem;font-weight:600;white-space:nowrap;cursor:pointer}
.seg button[aria-pressed=true]{background:var(--q-deep);border-color:var(--q-deep);color:var(--q-on-deep);font-weight:700}
.sets .fine{margin:.5rem 0 0;font-size:.8125rem;color:var(--ink-3)}
.steer{display:flex;align-items:center;gap:.625rem;height:3.25rem;box-sizing:border-box;padding:0 .375rem 0 .875rem;border-radius:.875rem;background:var(--raised);border:.125rem solid var(--rule);flex:0 0 auto}
.steer p{margin:0;font-size:.875rem;color:var(--ink-3);flex:1 1 auto;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.steer form{margin:0}
.steer .pill{height:2.5rem}
.round{box-sizing:border-box;width:2.5rem;height:2.5rem;border-radius:50%;border:.125rem solid var(--rule);color:var(--ink);display:inline-flex;align-items:center;justify-content:center;text-decoration:none;flex:0 0 auto}
.round svg{width:1.25rem;height:1.25rem}`;
// The list may be longer than a screen (a house with more DJs): it scrolls
// as a page, as the Shelf does.
const DJS_SCROLL = `
html,body{height:auto;overflow:visible}
html{overflow-y:auto;overflow-x:hidden;scroll-padding:1rem 0}`;

// A DJ's sleeve: the house's own cover of them, over their colours and name
// (what shows if the picture cannot be had).
const sleeve = (base, d, cls = "sleeve") => `<span class="${cls}" style="background:${esc(d.colour?.field ?? "#2B2B30")};color:${esc(d.colour?.ink ?? "#E9E8E3")}" aria-hidden="true">` +
  `<span class="sn">${esc(d.name)}</span><img src="${esc(base)}/tv/face/${esc(d.key)}.jpg" alt="" decoding="async"></span>`;
const BARS = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20V10M12 20V4M19 20v-7" stroke="currentColor" stroke-width="3" stroke-linecap="round"></path></svg>`;
// The DJ whose screen is open, for TV Bro's voice search: the house sets it
// with the screen and clears it with the list and the TV page; a page shown
// again from the browser's history (the remote's Back) says it again here.
const djCookieJs = (key) => key
  ? `try { document.cookie = "tvdj=" + ${JSON.stringify(key)} + "; Path=/; Max-Age=1800; SameSite=Lax; Secure"; } catch (e) {}`
  : `try { document.cookie = "tvdj=; Path=/; Max-Age=0; SameSite=Lax; Secure"; } catch (e) {}`;
const DJ_SCRIPT = (extra = "", key = null) => `<script>
(function () {
  var main = document.querySelector("main.tvd"); if (!main) return;
  ${TV_ARROWS_JS}
  function home() { return main.querySelector("[data-home]") || main.querySelector(".col button") || main.querySelector("a.pill"); }
  ${extra}
  /* A press is sent once, and says it is on its way (a DJ can take a few
     seconds to answer). */
  function label(b) { return b ? (b.querySelector("span") || b) : null; }
  main.addEventListener("submit", function (ev) {
    var f = ev.target; if (f.getAttribute("data-sent")) { ev.preventDefault(); return; }
    f.setAttribute("data-sent", "1");
    var l = label(f.querySelector("button"));
    if (l) { l.setAttribute("data-was", l.textContent); l.textContent = "Sending\u2026"; }
  });
  window.addEventListener("pageshow", function (ev) {
    ${djCookieJs(key)}
    if (ev.persisted) Array.prototype.forEach.call(main.querySelectorAll("form[data-sent]"), function (f) {
      f.removeAttribute("data-sent");
      var l = label(f.querySelector("button")); if (l && l.hasAttribute("data-was")) l.textContent = l.getAttribute("data-was");
    });
  });
  document.addEventListener("keydown", function (ev) {
    var dir = TV_DIRS[ev.key]; if (!dir || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    var was = document.activeElement;
    setTimeout(function () { if (document.activeElement === was) tvMove(main, dir, home); }, 0);
  });
  var el = tvPlace(main, "tv:djs", "a.dtile") || home(); if (el) el.focus();
})();
</script>`;

// The list. `groups` from tvdj.js tvDjList. EACH GROUP IN A BAND OF ITS OWN
// (the owner, 2026-11-16: "a narrow band around [each] group ... to visually
// separate the different djs and functionality"): the DJs on a preset of
// their own, the guest DJs who take turns on the guest preset, the writers.
// Every tile is the same width whatever band it is in.
export function renderTvDjs({ base, room = null, groups, touch = false }) {
  const q = room ? `?room=${encodeURIComponent(room.slug)}` : "";
  let first = true;
  const tile = (d) => {
    const t = `
      <a class="dtile${d.playing ? " on" : ""}" href="${esc(base)}/tv/dj/${esc(d.key)}${esc(q)}" data-f="dj:${esc(d.key)}" aria-label="${esc(d.name)}"${first ? " data-home" : ""}>${sleeve(base, d)}` +
      `<span class="dwhat">${d.playing ? `${BARS}${esc(d.btn ? `${d.btn} · Playing` : `${d.what} · Playing`)}` : esc(d.what)}</span></a>`;
    first = false;
    return t;
  };
  const band = (label, list) => `
    <section class="dband" aria-label="${esc(label)}"><p class="glabel">${esc(label)}</p>` +
    `<div class="dgrid" style="--n:${Math.min(6, list.length)}">${list.map(tile).join("")}
    </div></section>`;
  const g = groups.guests.length, w = groups.writers.length;
  const guestWords = `Guest DJs · take turns on ${groups.laneBtn ? `preset ${groups.laneBtn}` : "the guest preset"}`;
  const writerWords = "Writers · a set, a page if kept";
  // The house DJs first, so the first of them is the one in hand.
  const houseBand = groups.house.length ? band("On their own preset", groups.house) : "";
  const pair = [g ? band(guestWords, groups.guests) : "", w ? band(writerWords, groups.writers) : ""].join("");
  // Guests and writers side by side while they fit in a row of six.
  const rest = !g && !w ? "" : g + w <= 6 ? `
  <div class="dpair">${pair}
  </div>` : pair;
  return `${HEAD("The DJs, on the TV", DJ_CSS + DJS_SCROLL, touch)}
<main class="tvd list">
  <header class="dhead"><a class="pill" data-f="back" href="${esc(base)}/tv${esc(q)}">${TV_I_BACK}Home</a><h1>DJs</h1><span class="gap"></span>` +
    `${room ? `<p class="dnote">plays on the <b>${esc(room.name)}</b></p>` : ""}</header>${houseBand}${rest}
</main>
${DJ_SCRIPT()}
${touchJs(touch)}</body>
</html>
`;
}

const MIC = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="2"></rect><path d="M5 11a7 7 0 0 0 14 0M12 18v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path></svg>`;
const SLIDERS = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path><circle cx="16" cy="7" r="2" fill="none" stroke="currentColor" stroke-width="2"></circle><circle cx="10" cy="17" r="2" fill="none" stroke="currentColor" stroke-width="2"></circle></svg>`;

// How many rows of each a DJ's screen holds, so that it always fits: a
// writer's and a guest's beside their settings, a house DJ's in two columns
// under Play and Start fresh.
export const TV_DJ_ROWS = { ideas: 3 };

// One DJ's screen. `d` from tvdj.js tvDjFacts; `set` their settings on this
// TV; `action` the house's address for a press; `tune` Tune's address, or null.
export function renderTvDj({ base, room = null, d, set, action, tune = null, touch = false }) {
  const q = room ? `?room=${encodeURIComponent(room.slug)}` : "";
  const hidden = `<input type="hidden" name="room" value="${esc(room?.slug ?? "")}">`;
  const press = (act, label, { words = "", cls = "idea", home = false, title = "" } = {}) =>
    `<form method="post" action="${esc(action)}"><input type="hidden" name="do" value="${esc(act)}">${words ? `<input type="hidden" name="words" value="${esc(words)}">` : ""}${hidden}` +
    `<button type="submit" class="${cls}"${home ? " data-home" : ""}${title ? ` title="${esc(title)}"` : ""}>${label}</button></form>`;
  const kind = d.kind;
  const status = d.playing ? `<p class="status on">${BARS}Playing${d.playingOn ? ` on the ${esc(d.playingOn)}` : ""}</p>`
    : kind === "guest" && d.laneWords ? `<p class="status">On preset ${esc(String(d.laneBtn ?? 3))} now: <b>${esc(d.laneWords)}</b></p>` : "";
  const sub = kind === "house" ? `House DJ · preset ${d.btn}${d.summary ? ` · ${d.summary}` : ""}`
    : kind === "guest" ? `Guest DJ · endless on preset ${d.laneBtn ?? 3}${d.needs ? ` · needs ${d.needs}` : ""}`
    : `Writer · a set with notes, on the Requests preset`;
  const say = kind === "house"
    ? `Press <b>Guide</b> and say ${d.playing ? "which way" : "what you'd like"}, or press one: <span class="ex">“more upbeat”, “no ballads”</span>`
    : kind === "guest"
      ? `Press <b>Guide</b> and say ${d.needs ? esc(d.needs) : "what you'd like"}, or press one`
      : `Press <b>Guide</b> and say what it's about, or press one`;
  const seg = (name, opts) => `<div class="seg" role="group" data-set="${esc(name)}">${opts.map(([v, label]) =>
    `<button type="button" data-v="${esc(String(v))}" aria-pressed="${String(set[name]) === String(v)}">${esc(label)}</button>`).join("")}</div>`;
  const sets = kind === "writer" ? `
    <aside class="sets" aria-label="How">
      <p class="sl">Length</p>${seg("len", [[30, "30 min"], [60, "1 hour"], [90, "90 min"], [120, "2 hours"]])}
      <p class="sl">Notes</p>${seg("notes", [["short", "Short"], ["long", "Long read"]])}
      <p class="sl">Keep it on the Shelf</p>${seg("keep", [[true, "Yes"], [false, "No"]])}
      <p class="sl">Play when ready</p>${seg("start", [[true, "On"], [false, "Off"]])}${d.services ? `
      <p class="sl">On</p>${seg("svc", d.services.map((x) => [x.key, `${x.key === "tidal" ? "Tidal" : "Spotify"} · ${x.btn}`]))}` : ""}
      <p class="fine">Remembered for ${esc(d.name)} on this ${touch ? "tablet" : "TV"}.</p>
    </aside>` : kind === "guest" ? `
    <aside class="sets" aria-label="How">
      <p class="sl">Endless, on preset ${esc(String(d.laneBtn ?? 3))}</p>
      <p class="sl">If another guest DJ is playing</p>${seg("when", [["next", "After the song"], ["now", "Now"]])}
      <p class="fine">Remembered for ${esc(d.name)} on this ${touch ? "tablet" : "TV"}.</p>
    </aside>` : "";
  // THE IDEAS, AS LARGER CARDS OF UP TO TWO LINES (the owner, 2026-11-16,
  // board 11, A: the last asks gone, "to free up room"): the guest preset's
  // neighbours while this guest holds it, otherwise the DJ's own; three.
  const ideaList = (d.near?.list?.length ? d.near.list : d.ideas).slice(0, TV_DJ_ROWS.ideas);
  const ideaLabel = d.near?.list?.length ? d.near.label : `${d.name}'s ideas`;
  const cards = ideaList.map((w, i) => press("words", esc(w), { words: w, cls: "idea", title: w, home: i === 0 && kind !== "house" })).join("");
  const surprise = kind !== "house" ? press("surprise", "Surprise me", { cls: "alt" }) : "";
  const ideasHead = ideaList.length || surprise ? `<div class="lrow"><p class="glabel">${esc(ideaLabel)}</p>${surprise}</div>` : "";
  // ON A TABLET, A BOX TO TYPE THE ASK (touch.js): it sends what an idea's
  // button sends, the words and the room.
  const hint = kind === "house" ? (d.playing ? "Type which way" : "Type what you'd like")
    : kind === "guest" ? `Type ${d.needs || "what you'd like"}` : "Type what it's about";
  const sayit = touch
    ? `<form method="post" action="${esc(action)}" class="tabask"><input type="hidden" name="do" value="words">${hidden}` +
      `<input type="text" name="words" maxlength="200" required autocomplete="off" autocapitalize="sentences" enterkeyhint="send" aria-label="Your ask" placeholder="${esc(hint)}…">` +
      `<button type="submit" class="pill">Ask</button></form>`
    : `<p class="sayit"><span class="mic">${MIC}</span><span>${say}</span></p>`;
  const body = kind === "house"
    ? `
  <div class="body one">
    <div class="col">${sayit}${ideasHead}<div class="ideas3">${cards}</div>
    </div>
  </div>`
    : `
  <div class="body">
    <div class="col">${sayit}${ideasHead}${cards}
    </div>${sets}
  </div>`;
  const top = kind === "house" ? `
  <div class="bigs">${press("play", `<b>Play preset ${esc(String(d.btn))}</b><span>${esc(d.carries ?? "Endless")}</span>`, { cls: "big", home: true })}` +
      `${press("fresh", `<b>Start fresh</b><span>A new one-hour opening · 1 DJ run (${esc(String(d.runsLeft))} left today)</span>`, { cls: "big" })}</div>` : "";
  const steerRow = `
  <section class="steer" aria-label="While ${esc(d.name)} plays"><p>${kind === "writer"
    ? `While ${esc(d.name)}'s set plays: the rest is replaced after the song`
    : `While ${esc(d.name)} plays`}</p>${press("more", "More like this", { cls: "pill" })}${press("change", "Change it up", { cls: "pill" })}${
    kind === "guest" && d.onLane ? press("fresh", "Start fresh", { cls: "pill" }) : ""}${tune ? `<a class="round" href="${esc(tune)}" aria-label="Tune ${esc(d.name)}">${SLIDERS}</a>` : ""}</section>`;
  const script = DJ_SCRIPT(`
  /* THE SETTINGS, REMEMBERED FOR THIS DJ ON THIS TV: a cookie the house reads
     when the words come, from a button here or from the Guide key. */
  var KEY = ${JSON.stringify(d.key)}, set = ${JSON.stringify(set)};
  function save() {
    var v = [set.len, set.notes, set.keep ? 1 : 0, set.start ? 1 : 0, set.when, set.svc].join(".");
    try { document.cookie = "tvs-" + KEY + "=" + v + "; Path=/; Max-Age=31536000; SameSite=Lax; Secure"; } catch (e) {}
  }
  Array.prototype.forEach.call(main.querySelectorAll(".seg[data-set]"), function (g) {
    var name = g.getAttribute("data-set");
    Array.prototype.forEach.call(g.querySelectorAll("button"), function (b) {
      b.addEventListener("click", function () {
        var v = b.getAttribute("data-v");
        set[name] = v === "true" ? true : v === "false" ? false : /^\\d+$/.test(v) ? Number(v) : v;
        Array.prototype.forEach.call(g.querySelectorAll("button"), function (o) { o.setAttribute("aria-pressed", String(o === b)); });
        save();
      });
    });
  });`, d.key);
  return `${HEAD(`${d.name}, on the TV`, DJ_CSS, touch)}
<main class="tvd one">
  <header class="dhead"><a class="pill" data-f="back" href="${esc(base)}/tv/djs${esc(q)}">${TV_I_BACK}DJs</a>${sleeve(base, d, "sleeve mini")}` +
    `<div class="who"><h1>${esc(d.name)}</h1><p>${esc(sub)}</p></div><span class="gap"></span>${status}</header>${top}${body}${steerRow}
</main>
${script}
${touchJs(touch)}</body>
</html>
`;
}

// TALK ON THE TV (MC-48, the owner 2026-11-19; the canvas "Talk on the TV"):
// the phone's Talk, made for a TV and its remote. The line, the minutes, the
// hang-up rules and the receiver's switch are the phone's own script
// (programs.js talkScript); only the markup is the TV's. In the fmwax TV app
// Guide held is the hold (the app hands Guide to window.fmwaxGuide); OK held
// on the button works anywhere. No speaker picker: the TV page's room, or
// another said by voice.
// THE SCREEN REDRAWN (the owner, 2026-12-02, from the couch: "there is not a
// lot of space for the text between the desk and the user ... nice to see
// more history ... too much space occupied already with instructions and
// help text", and "maybe the talk page should show what the current playing
// song is"; the canvas "Talk on the TV, redesigned"). The circle is smaller,
// on the left, with what is playing in the room under it; the right two
// thirds are the conversation, newest at the bottom, older turns fading
// upward and kept from call to call while the screen is open. The help is
// gone but for examples shown until the first word, and one line in the foot.
// THE SLEEVE BESIDE IT (the owner, 2026-12-03, from the canvas "The Talk Page,
// Redrawn", TV direction B: "build ... B for the tv"). Talk on the TV is a
// short visit while music plays and most questions from the couch are about
// the song, so what is playing has the left column: the record's sleeve,
// large, with the song under it, still the way to Now Playing. The circle is
// small, in a row above the conversation, its words beside it and the line's
// caption at the row's end. With nothing playing the column is gone and the
// conversation has the whole screen.
const TALK_TV_CSS = `
main.tvd.talk{box-sizing:border-box;height:100vh;display:flex;flex-direction:column;gap:1rem;padding:1.5rem 2.5rem 1rem}
.dhead{display:flex;align-items:center;gap:1rem}
.dhead h1{margin:0;font-size:2rem;font-weight:800;letter-spacing:-.03rem}
.dhead .gap{flex:1}
.tbody{flex:1;min-height:0;display:flex;gap:2.25rem}
/* WHAT IS PLAYING, the left column: the sleeve at the column's width, the
   song under it. One link, the way to Now Playing; its focus is the house's
   amber block, as on every tile. */
.tnow{flex:none;width:15rem;min-height:0;display:flex;flex-direction:column}
.tnc{box-sizing:border-box;display:flex;flex-direction:column;margin:-.5rem;padding:.375rem;border-radius:1rem;border:.125rem solid transparent;color:var(--ink);text-decoration:none}
.tnart{flex:none;width:15rem;height:15rem;border-radius:.75rem;background:var(--sleeve);display:flex;align-items:center;justify-content:center;overflow:hidden}
.tnart img{width:100%;height:100%;object-fit:cover;display:block}.tnart svg{width:4.5rem;height:4.5rem;color:var(--q-ink)}
.tk{font-size:.6875rem;font-weight:700;letter-spacing:.11rem;text-transform:uppercase;color:var(--ink-2)}
.tnc .tk{margin-top:.75rem}
.tnw{display:flex;flex-direction:column;gap:.1875rem;min-width:0;margin-top:.375rem}
.tnw b{font-size:1.375rem;font-weight:800;line-height:1.2;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.tnw span{font-size:1rem;line-height:1.25;color:var(--ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tnw span.tnd{font-size:.875rem;color:var(--q-ink)}
.tright{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;gap:.875rem}
/* THE CIRCLE'S ROW: the button is the circle and its words, one target for
   the remote; the line's caption (the countdown, a fault) ends the row. */
.trow{flex:none;display:flex;align-items:center;gap:1.5rem;padding:.375rem 0 0 .5rem}
.hold{flex:none;display:flex;align-items:center;gap:1.125rem;margin:0;padding:0;border:0;background:transparent;color:var(--ink);font:inherit;text-align:left;cursor:pointer}
.hold .orb{flex:none;box-sizing:border-box;width:4.5rem;height:4.5rem;border-radius:50%;border:.25rem solid var(--rule);background:var(--raised);display:flex;align-items:center;justify-content:center;transition:background .12s ease,border-color .12s ease,box-shadow .12s ease}
.hold .orb svg{width:1.875rem;height:1.875rem;color:var(--focus)}
.hold .hw{display:flex;flex-direction:column;gap:.1875rem}
.hold .hk{font-size:1.375rem;font-weight:800;line-height:1.2}.hold .hs{font-size:.875rem;color:var(--ink-2);line-height:1.3}
/* THE BUTTON SAYS THE PHASE (MC-48): the remote's focus is the circle's amber
   edge, never its fill, so the fill can say what the line does. */
main.talk .hold:focus{background:transparent!important;border-color:transparent!important;color:#E9E8E3!important;--ink:#E9E8E3;--ink-2:#A9AAB2;--q-ink:#AFC2E0}
main.talk .hold:focus .orb{border-color:var(--focus)}
main.talk[data-phase=opening] .hold .orb{border-style:dashed}
main.talk[data-phase=opening] .hold .orb svg{color:#9A9CA4}
main.talk[data-phase=listening] .hold .orb{background:var(--focus);border-color:var(--focus);box-shadow:0 0 0 calc(.3125rem + var(--lvl,0) * 1.5rem) rgba(242,182,58,.3)}
main.talk[data-phase=listening] .hold .orb svg{color:var(--on-focus)}
/* HANDS-FREE (the trial, 2026-12-02; the owner: "should the talk circle have
   a different color depending on the status?"). Amber on the screen whenever
   the microphone is open: WAITING (standby) is the dark circle with an amber
   edge, breathing slowly, and the ring still shows what the microphone hears;
   listening is the full amber, as held. The last ten quiet seconds the edge
   fades (data-leaving) and the caption counts down. */
@keyframes hfwait{0%,100%{box-shadow:0 0 0 calc(.1875rem + var(--lvl,0) * 1.5rem) rgba(242,182,58,.16)}50%{box-shadow:0 0 0 calc(.625rem + var(--lvl,0) * 1.5rem) rgba(242,182,58,.3)}}
main.talk[data-phase=waiting] .hold .orb{background:var(--raised);border-color:var(--focus);animation:hfwait 2.8s ease-in-out infinite}
main.talk[data-leaving] .hold .orb{animation:none;border-color:rgba(242,182,58,.4);box-shadow:none}
main.talk[data-leaving] .tstate{color:var(--focus)}
.pill.guard[aria-pressed=true]{border-color:var(--focus);color:var(--focus)}
main.talk[data-phase=thinking] .hold .orb,main.talk[data-phase=speaking] .hold .orb{background:#3B5378}
main.talk[data-phase=thinking] .hold .orb svg,main.talk[data-phase=speaking] .hold .orb svg{color:#AFC2E0}
main.talk[data-hf="1"][data-mic="1"][data-phase=thinking] .hold .orb,main.talk[data-hf="1"][data-mic="1"][data-phase=speaking] .hold .orb{border-color:var(--focus)}
.tstate{margin:0 0 0 auto;max-width:17rem;min-height:1.3em;font-size:.9375rem;font-weight:600;line-height:1.3;text-align:right;color:var(--ink-2)}
.thist{flex:1;min-height:0;display:flex;flex-direction:column;justify-content:flex-end;gap:.75rem;padding-left:.5rem;overflow:hidden;-webkit-mask-image:linear-gradient(to bottom,transparent 0,#000 22%);mask-image:linear-gradient(to bottom,transparent 0,#000 22%)}
.thist:empty{display:none}
.turn{flex:none;display:flex;flex-direction:column;gap:.1875rem;align-items:flex-start;opacity:.62}
.turn .tw{font-size:.6875rem;font-weight:700;letter-spacing:.11rem;text-transform:uppercase;color:var(--q-ink)}
.turn p{margin:0;max-width:94%;font-family:Newsreader,Georgia,serif;font-size:1.1875rem;line-height:1.36;overflow-wrap:anywhere}
.turn.you{align-items:flex-end}.turn.you .tw{color:var(--ink-2)}
.turn.you p{max-width:80%;padding:.4375rem .8125rem;border-radius:.875rem .875rem .25rem .875rem;background:var(--mark);font-family:inherit;font-size:1.0625rem;font-weight:600;line-height:1.3}
.turn:nth-last-child(-n+2){opacity:1}
.turn:nth-last-child(-n+2) p{font-size:1.4375rem}.turn.you:nth-last-child(-n+2) p{font-size:1.25rem}
/* Kept from the visit before (talk:hist): quieter, and never the large size. */
.turn.old,.turn.old:nth-last-child(-n+2){opacity:.45}
.turn.old:nth-last-child(-n+2) p{font-size:1.1875rem}.turn.you.old:nth-last-child(-n+2) p{font-size:1.0625rem}
.ttry{flex:1;min-height:0;display:flex;flex-direction:column;justify-content:center;gap:.625rem;padding-left:.5rem}
.thist:not(:empty)+.ttry{display:none}
.ttry p{margin:0;font-family:Newsreader,Georgia,serif;font-size:1.625rem;line-height:1.3;color:var(--ink-2)}
.tfoot{display:flex;align-items:center;flex-wrap:nowrap;white-space:nowrap;gap:1rem;border-top:.125rem solid var(--rule);padding-top:.625rem;font-size:.875rem;color:var(--ink-2)}
.tfoot p{margin:0}.tfoot .meter{color:var(--ink)}.tfoot .gap{flex:1}.tfoot b{color:var(--ink);font-weight:600}`;
const TALK_I_NOTE = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l10-2v12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"></path><circle cx="6.5" cy="18" r="2.5" fill="none" stroke="currentColor" stroke-width="1.8"></circle><circle cx="16.5" cy="16" r="2.5" fill="none" stroke="currentColor" stroke-width="1.8"></circle></svg>`;
export function renderTvTalk({ base, room = null, devices = [], used = 0, usedSec = 0, cap = 60, idleMs = 30000, beatMs = 30000, rateCents = 5,
  handsFree = false, standbyCents = 2, quietMs = 15000, micGain = 0, hfSwitch = false, touch = false }) {
  const q = room ? `?room=${encodeURIComponent(room.slug)}` : "";
  const here = room?.name ?? devices[0] ?? "";
  const dollars = (sec) => `$${(Math.max(0, Number(sec) || 0) / 60 * (Number(rateCents) || 5) / 100).toFixed(2)}`;
  const chooser = devices.map((d) => `<option${d === here ? " selected" : ""}>${esc(d)}</option>`).join("");
  const mic = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="2"></rect><path d="M5 11a7 7 0 0 0 14 0M12 18v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path></svg>`;
  // ON A TABLET (touch.js): held with a finger; hands-free, where its switch
  // is on, waits for one tap before the line opens, since an iPad plays a
  // page no sound until a touch (the owner's trial, 2026-12-20: "it didnt give
  // me audio andswers at all only textt"). Held to talk, the hold is the touch.
  const tapFirst = touch && handsFree;
  const head = HEAD("Talk, on the TV", TALK_TV_CSS, touch)
    .replace("family=Archivo:wght@400;600;700;800", "family=Archivo:wght@400;600;700;800&family=Newsreader:opsz,wght@6..72,400");
  return `${head}
<main class="tvd talk" data-phase="rest"${tapFirst ? "" : ` data-preopen="1"`} data-return="1" data-level="1" data-base="${esc(base)}" data-room="${esc(here)}" data-idle="${Number(idleMs) || 30000}" data-beat="${Number(beatMs) || 30000}" data-rate="${Number(rateCents) || 5}"${handsFree ? ` data-handsfree="1" data-rate2="${Number(standbyCents) || 2}" data-idle2="${Number(quietMs) || 15000}"${Number(micGain) > 1 ? ` data-micgain="${Number(micGain)}"` : ""}` : ""}>
  <header class="dhead"><a class="pill" data-f="back" href="${esc(base)}/tv${esc(q)}">${TV_I_BACK}Home</a><h1>Talk</h1><span class="gap"></span>` +
    `<select id="talkdev" name="device" hidden aria-label="Speaker to play on">${chooser}</select>` +
    // The trial's own switch, for the couch: Talk's voice comes out of the
    // room's speakers and the microphone is open, so with the guard on the
    // microphone is closed while the desk speaks (and it cannot be talked over).
    // A tablet's own switch for it (tablet.js), where the house has hands-free.
    (touch && hfSwitch ? `<button class="pill tabhf" type="button" data-tabhf="${handsFree ? 1 : 0}" aria-pressed="${handsFree}">Hands-free: ${handsFree ? "on" : "off"}</button>` : "") +
    (handsFree ? `<button class="pill guard" id="hfguard" type="button" aria-pressed="false" hidden>Echo guard: off</button>` : "") +
    `<button class="pill hangup" id="hangup" type="button" hidden>Hang up</button></header>
  <div class="tbody">${room ? `
    <section class="tnow" id="tnow" data-slug="${esc(room.slug)}" hidden aria-label="What's playing">
      <a class="tnc" id="tngo" data-f="now" href="${esc(base)}/tv${esc(q)}" aria-label="Go to Now playing"><div class="tnart" id="tnart">${TALK_I_NOTE}</div><span class="tk" id="tnk">Now playing · ${esc(here)}</span><div class="tnw"><b id="tnt"></b><span id="tna"></span><span class="tnd" id="tnd"></span></div></a></section>` : ""}
    <div class="tright">
      <div class="trow"><button class="hold" id="hold" type="button" aria-pressed="false" data-home><span class="orb">${mic}</span><span class="hw"><span class="hk">${tapFirst ? "Tap" : touch ? "Hold" : "Hold OK"}</span><span class="hs">${tapFirst ? "then just speak" : "and speak"}</span></span></button><p class="tstate" id="tstate" aria-live="polite">${tapFirst ? "Tap the button once, then just speak." : "Hold the button and speak."}</p></div>${touch ? `
      <p class="tabvoice" id="tabvoice" hidden>Tap the screen once to hear Talk’s voice.</p>` : ""}
      <div class="thist" id="thistory" aria-live="polite" aria-label="The conversation"></div><div class="ttry"><span class="tk">Things to say</span><p>“Tell me about this song.”</p><p>“What’s playing?”</p><p>“Soul, some Stax, for an hour.”</p><p>“Back to the music.”</p></div>
      <dl class="exchange lastex" id="exchange" hidden><dt>You</dt><dd id="you"></dd><dt>Desk</dt><dd id="desk"></dd></dl>
    </div>
  </div>
  <footer class="tfoot"><p id="minutes">${Number(used) || 0} of ${cap} minutes today · about ${dollars(usedSec)}</p>` +
    `<p class="meter" id="meter" hidden></p><span class="gap"></span><p id="tspk">${spkWords(here)}</p>` +
    (handsFree ? `<p class="thelp">Say <b>“back to the music”</b> to hang up</p>` : touch ? "" : `<p class="thelp">Quick commands without Talk: press Guide on any other screen</p>`) + `</footer>
  <audio id="voice" autoplay playsinline></audio>
</main>
${DJ_SCRIPT(`
  /* The button says the phase (MC-48); the key is Guide in the fmwax TV app,
     OK elsewhere${touch ? ", and a finger on a tablet" : ""}. */
  var app = false; try { app = !!window.fmwaxTV; } catch (e) {}
  var key = app ? "Guide" : "OK", hk = main.querySelector(".hold .hk"), hs = main.querySelector(".hold .hs");
  var WORDS = { rest: [${touch ? JSON.stringify(tapFirst ? "Tap" : "Hold") : `"Hold " + key`}, ${tapFirst ? `"then just speak"` : touch ? `"and speak"` : `app ? "or hold OK here" : "and speak"`}], ready: [${touch ? JSON.stringify(tapFirst ? "Tap" : "Hold") : `"Hold " + key`}, ${tapFirst ? `"then just speak"` : `"and speak"`}],
    opening: ["Getting ready\\u2026", "wait for Listening"], listening: ["Listening", "let go when done"],
    thinking: ["Thinking\\u2026", ""], speaking: ["Speaking", ${touch ? `"hold to say more"` : `"hold " + key + " to say more"`}] };
  /* Hands-free (the trial): nothing is held, so the words say what the line
     does; data-hf is set once the house says the line waits for a voice. */
  var HF = { rest: [${touch ? `"Tap"` : `"Press " + key`}, "to talk again"], ready: ["Listening", "just speak"],
    opening: ["Getting ready\\u2026", "one moment"], waiting: ["Say something", "the microphone is on"],
    listening: ["Listening", "just speak"], thinking: ["Working\\u2026", ""], speaking: ["Speaking", ""] };
  function words() { var hfOn = main.getAttribute("data-hf") === "1", ph = main.getAttribute("data-phase"), w = (hfOn ? HF : WORDS)[ph] || WORDS.rest;
    /* The echo guard closes the microphone while the desk speaks: a press cuts in. */
    if (hfOn && ph === "speaking" && main.getAttribute("data-guard") === "1") w = ["Speaking", ${touch ? `"tap to cut in"` : `"press " + key + " to cut in"`}]; if (hk) hk.textContent = w[0]; if (hs) { hs.textContent = w[1]; hs.hidden = !w[1]; } }
  words(); new MutationObserver(words).observe(main, { attributes: true, attributeFilter: ["data-phase", "data-hf", "data-guard"] });
  /* WHAT IS PLAYING IN THE ROOM (the owner, 2026-12-02), from the TV page's
     own look (GET .../tv/now). Asked once with the screen and after Talk has
     done something; again every half minute only while a look costs Spotify
     nothing (the answer's "cheap"). */
  var np = document.getElementById("tnow"), npTimer = null, go = document.getElementById("tngo");
  /* THE BOX IS A WAY BACK (the owner, 2026-12-02: "scroll there with the
     remote and press it and then go to the now playing page"): it opens the
     TV page on its Now Playing display, as that page does when it comes back
     to one (its own "tv:view" note). Leaving this screen hangs up. */
  if (go) go.addEventListener("click", function () { try { sessionStorage.setItem("tv:view", "dis"); } catch (e) {} });
  function npLook() {
    clearTimeout(npTimer); npTimer = null;
    if (!np || document.hidden) return;
    fetch(main.getAttribute("data-base") + "/tv/now?room=" + encodeURIComponent(np.getAttribute("data-slug")), { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (a) {
        if (!a || !a.band) return;
        var b = a.band, live = b.tone === "live", art = document.getElementById("tnart");
        if (!live && !b.still) { np.hidden = true; }
        else {
          document.getElementById("tnk").textContent = (live ? "Now playing" : "Last played") + " \\u00b7 " + main.getAttribute("data-room");
          document.getElementById("tnt").textContent = b.title || "";
          document.getElementById("tna").textContent = b.artist || b.line2 || "";
          document.getElementById("tnd").textContent = b.line3 || "";
          var img = art.querySelector("img"), ph = art.querySelector("svg");
          if (b.art) { if (!img) { img = document.createElement("img"); img.alt = ""; art.appendChild(img); } if (img.getAttribute("src") !== b.art) img.src = b.art; img.hidden = false; if (ph) ph.style.display = "none"; }
          else { if (img) img.hidden = true; if (ph) ph.style.display = ""; }
          np.hidden = false;
        }
        if (a.cheap) npTimer = setTimeout(npLook, 30000);
      }).catch(function () {});
  }
  npLook();
  document.addEventListener("house:pick", function () { clearTimeout(npTimer); npTimer = setTimeout(npLook, 5000); });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) npLook(); });`)}
${talkScript()}
${touchJs(touch)}</body>
</html>`;
}

// ABOUT FMWAX (the owner, 2026-11-19: "a dedicated page for the about
// information ... on the fmwax logo": the version, how far from GitHub, the
// helper, the Alexa skill, and help). Its own screen (the owner's choice),
// with the remote's keys. Read from the house's own records only: no Spotify
// call. What only the TV app knows (its version, the receiver) its script
// fills in.
const ABOUT_CSS = `
main.tvd.about{box-sizing:border-box;height:100vh;display:flex;flex-direction:column;gap:1rem;padding:1.5rem 2.5rem 1.25rem}
.dhead{display:flex;align-items:center;gap:1rem}
.dhead h1{margin:0;font-size:2rem;font-weight:800;letter-spacing:-.03rem}
.acols{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:1.75rem}
.acol{display:flex;flex-direction:column;gap:1rem;min-width:0}
.ablock{border-radius:.875rem;background:var(--raised);padding:.875rem 1.125rem}
.ablock h2{margin:0 0 .5rem;font-size:.8125rem;font-weight:700;letter-spacing:.125rem;text-transform:uppercase;color:var(--ink-2)}
.ablock p{margin:0;font-size:1rem;line-height:1.4}
.ablock p+p{margin-top:.375rem}
.arows{margin:0;display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:1rem;row-gap:.4375rem;align-items:baseline}
.arows dt{font-size:.9375rem;font-weight:700;color:var(--ink);white-space:nowrap}
.arows dd{margin:0;font-size:.9375rem;line-height:1.35;color:var(--ink-2)}
.arows dd b{color:var(--ink);font-weight:600}
.arows .on{color:#8FD19E}.arows .off{color:#F2B63A}
.arows .k{display:inline-block;min-width:4.5rem;padding:.0625rem .5rem;border:.0625rem solid var(--rule);border-radius:.375rem;font-weight:700;color:var(--ink);text-align:center}`;
export function renderTvAbout({ base, room = null, version = null, rows = [], talk = false, touch = false }) {
  const q = room ? `?room=${encodeURIComponent(room.slug)}` : "";
  const ver = String(version ?? "").split(/(?<=\.)\s+/).filter(Boolean);
  const row = (r) => `<dt>${esc(r.label)}</dt><dd>${r.tone ? `<span class="${r.tone === "on" ? "on" : "off"}">${esc(r.state)}</span>` : `<b>${esc(r.state)}</b>`}${r.more ? ` · ${esc(r.more)}` : ""}</dd>`;
  const key = (k, what, cls = "") => `<dt${cls ? ` class="${cls}"` : ""}><span class="k">${esc(k)}</span></dt><dd${cls ? ` class="${cls}"` : ""}>${esc(what)}</dd>`;
  return `${HEAD("About fmwax, on the TV", ABOUT_CSS, touch)}
<main class="tvd about">
  <header class="dhead"><a class="pill" data-f="back" href="${esc(base)}/tv${esc(q)}" data-home>${TV_I_BACK}Home</a><h1>About fmwax</h1></header>
  <div class="acols">
    <div class="acol">
      <section class="ablock" aria-label="This house"><h2>This house</h2>${ver.length ? ver.map((l) => `<p>${esc(l)}</p>`).join("") : "<p>This house doesn't know its own version.</p>"}
        ${touch ? `<p class="tabapp">On this tablet: the TV's screens, by touch.</p>` : `<p class="tvapp" hidden></p>`}</section>
      <section class="ablock" aria-label="What's connected"><h2>What's connected</h2>
        <dl class="arows">${rows.map(row).join("")}<dt class="rcv" hidden>Receiver</dt><dd class="rcv" hidden></dd></dl></section>
    </div>
    <div class="acol">${touch ? `
      <section class="ablock" aria-label="This tablet"><h2>This tablet</h2>
        <p>Setup, the Spotify sign-in and the house rules are on the phone’s pages.</p>
        <p class="tabways"><a class="pill" href="${esc(base)}/wiim">The phone’s pages</a><a class="pill" href="${esc(base)}/tablet?off=1">Switch the tablet look off</a></p></section>` : `
      <section class="ablock" aria-label="The remote"><h2>The remote</h2>
        <dl class="arows">${[
          key("OK", "Press what's selected" + (talk ? "; held on Talk's button, talk" : "")),
          key("Guide", "A quick command: say “skip”, “Hank, Daptone”, “what's playing”", "app"),
          talk ? key("Guide held", "On Talk: talk while you hold it. Elsewhere, about a second: open Talk", "app") : "",
          key("Back", "Close what's open, then the page before"),
          key("Back held", "The TV page's address (to set it again)", "app"),
          key("fmwax", "Your remote's fmwax button, if you set one up: fmwax and the receiver's input", "app"),
        ].join("")}</dl></section>`}
      <section class="ablock" aria-label="Help"><h2>More help</h2>
        <p>On the phone, at the foot of the Speakers tab: <b>Voice on the TV</b> (what to say), <b>House rules</b> (how everything behaves), and <b>Use</b>.</p></section>
    </div>
  </div>
</main>
${DJ_SCRIPT(`
  /* What only the fmwax TV app knows: its version and the receiver it
     switches for Talk. In a browser the app's keys are left out. */
  var m = /fmwaxTV\\/([0-9][0-9A-Za-z.]*)/.exec(navigator.userAgent), app = false;
  try { app = !!window.fmwaxTV; } catch (e) {}
  var ta = main.querySelector(".tvapp");
  if (ta) { ta.textContent = app ? "On this TV: the fmwax TV app" + (m && m[1].indexOf(".") > 0 ? " " + m[1] : "") + "." : "On this TV: a browser, not the fmwax TV app."; ta.hidden = false; }
  if (!app) Array.prototype.forEach.call(main.querySelectorAll(".app"), function (el) { el.hidden = true; });
  var rc = false; try { rc = app && window.fmwaxTV.sound && window.fmwaxTV.sound(); } catch (e) {}
  if (app) Array.prototype.forEach.call(main.querySelectorAll(".rcv"), function (el) {
    el.hidden = false; if (el.tagName === "DD") el.innerHTML = rc ? '<span class="on">Set</span> · goes to the TV’s sound while Talk is open' : '<span class="off">Not set</span> · Talk is heard only if the TV’s sound is';
  });`)}
${touchJs(touch)}</body>
</html>`;
}
