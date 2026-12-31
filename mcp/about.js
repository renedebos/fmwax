// ABOUT THIS SONG (MC-43, tasks/mc43-about-this-song.md; the owner chose C on
// the canvas "About This Song", 2026-11-14). A chip in the now bar's panel
// opens a view in the panel: what the DJ wrote about the playing song, when
// it comes from a Shelf page, and a link that opens the house's assistant
// with the question typed.
//
// Measured before it was built: `claude.ai/new?q=` opens signed in with the
// question typed and NOT sent, under Claude's red caution note (shown for
// every link that types a question in; it cannot be turned off). On the
// owner's iPhone it opened in Safari, signed in.
//
// Nothing here calls Spotify. The DJ's words are one read of the program
// record, made only when the chip is tapped, never on the bar's poll.
import { esc } from "./programs.js";

// A Spotify title without its suffixes: " - 2010 Remaster", " - 1977
// Version", " - The John Peel Session 27/08/1979", "(Remastered 2009)". Kept
// for the question and for finding the song in the page's words.
export function cleanSongTitle(title) {
  let t = String(title ?? "").replace(/\s+/g, " ").trim();
  t = t.replace(/\s+-\s+.*$/, "");
  t = t.replace(/\s*[([][^)\]]*\b(remaster(ed)?|mono|stereo|version|mix|edit|live|demo|session|bonus)\b[^)\]]*[)\]]\s*$/i, "");
  return t.trim().slice(0, 200);
}

// For matching only: lower case, straight quotes, one space.
const fold = (s) => String(s ?? "").toLowerCase().replace(/[‘’ʼ`]/g, "'").replace(/[“”]/g, '"')
  .replace(/\s+/g, " ").trim();

// The stop of a page that holds the track, and its paragraph that names the
// song (else the stop's first paragraph). Null for a page with no words for
// that stop (a setlist), or a track not on the page.
export function aboutStop(rec, uri, title) {
  const sections = Array.isArray(rec?.sections) ? rec.sections : [];
  const want = String(uri ?? "");
  if (!/^spotify:track:[A-Za-z0-9]{22}$/.test(want)) return null;
  const i = sections.findIndex((s) => (Array.isArray(s?.tracks) ? s.tracks : []).some((t) => t?.uri === want));
  if (i < 0) return null;
  const sec = sections[i];
  const paras = (Array.isArray(sec?.prose) ? sec.prose : []).map((b) => String(typeof b === "string" ? b : b?.text ?? "").trim()).filter(Boolean);
  if (!paras.length) return null;
  const name = fold(cleanSongTitle(title));
  const named = name.length >= 2 ? paras.find((p) => fold(p).includes(name)) : null;
  return {
    index: i,
    label: String(sec?.label ?? "").trim() || `Part ${i + 1}`,
    years: String(sec?.years ?? "").trim() || null,
    heading: String(sec?.heading ?? "").trim() || null,
    text: (named ?? paras[0]).slice(0, 4000),
  };
}

// WHICH ASSISTANT A HOUSE USES, when it has no curator to say (2026-11-14,
// the owner: "will this work for the forum user when they only run
// chatgpt?"). A house at the first two levels has no curator, but it keeps
// which app fetched its tools at the owner's door (settings.js, the setup
// page's "ChatGPT holds today's tools" line): the newer of Claude's and
// ChatGPT's fetches names it. Null when neither has fetched them.
export function assistantOf(lists) {
  const f = lists?.connector?.fetched ?? {};
  const at = (c) => Date.parse(f?.[c]?.at ?? "") || 0;
  const claude = at("claude"), chatgpt = at("chatgpt");
  if (!claude && !chatgpt) return null;
  return chatgpt > claude ? "chatgpt" : "claude";
}

// The house's one assistant (one engine per house, 2026-11-14): its curator's,
// else the app that talks to it (assistantOf), else Claude. Measured: both
// links open the app with the question typed and wait to be sent (Claude's
// 2026-11-14 on the owner's iPhone, from the house's app; ChatGPT's the same
// night), and only Claude's shows a caution note first.
export function askLink(kind, title, artist) {
  const t = cleanSongTitle(title);
  const a = String(artist ?? "").replace(/\s+/g, " ").trim().slice(0, 200);
  const q = `Tell me about the song “${t}”${a ? ` by ${a}` : ""}.`;
  return kind === "chatgpt"
    ? { name: "ChatGPT", href: `https://chatgpt.com/?q=${encodeURIComponent(q)}` }
    : { name: "Claude", href: `https://claude.ai/new?q=${encodeURIComponent(q)}` };
}

const BACK = `<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg>`;
const ASK = `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"></path></svg>`;
const OUT = `<svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 16L16 8M9 8h7v7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg>`;
const ON = `<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg>`;

// The view the panel shows, as HTML for the bar's script to put in the panel
// (as Tune's form is). `stop` from aboutStop, or null; `page` the Shelf
// page's address with the stop's anchor; `dj` the writer's name.
// `read` (readmore.js, 2026-11-22): the Guardian's pieces about the artist,
// { name, items }. On a phone each opens on the Guardian's own site, which is
// free to read and built for a phone; the TV reads them in place.
// `find` (readfind.js): where the song stands with the curator's web search:
// its pieces (each with its `line`), a search waiting, or the button.
// SONG FACTS ON THE PHONE (2026-12-13, the owner: "Is the Wikipedia section
// for 'about this song' not available on the phone but only on tv page?").
// What the TV draws in its About this song (tv.js fillAbout), from the same
// lookups (routes.js songInfo): the facts as rows, the song's Wikipedia
// opening (else its album's, else Genius's words), Last.fm's and the
// artist's when little is said, whose words each is, and More from Wikipedia
// as a button the bar's script answers from the TV's own door.
const names = (r) => !r?.top?.length ? "" :
  r.top.map((x) => `“${x.t}”, ${x.a}${x.y ? ` (${x.y})` : ""}`).join("; ") + (r.n > r.top.length ? ` · ${r.n - r.top.length} more` : "");
const wikiOf = (f) => f?.wiki?.text ? f.wiki : f?.albumWiki?.text ? f.albumWiki : null;
export function factsView({ facts: f = null, genius: g = null, extra: x = null }) {
  if (!f && !g && !x) return "";
  const rows = [];
  const row = (k, v) => { if (v) rows.push(`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`); };
  row("Written by", ((f?.writers?.length ? f.writers : g?.writers) ?? []).join(", "));
  if (f) {
    // "1985-04-27 to 1986-02-10" said as years: "1985 to 1986".
    const rec = f.recorded ? String(f.recorded).replace(/(\d{4})(-\d{2}){0,2}/g, "$1").replace(/^(\d{4}) to \1$/, "$1") : "";
    row(f.live ? "Recorded live" : "Recorded", [rec, f.place].filter(Boolean).join(", "));
    row("First released", f.released ? String(f.released) : "");
    row("On the album", f.album?.title ? `${f.album.title}${f.album.year ? ` (${f.album.year})` : ""}` : "");
  }
  if (g) {
    row("Produced by", (g.producers ?? []).join(", "));
    row("A cover of", names(g.coverOf));
    row("Samples", names(g.samples));
    row("Sampled in", names(g.sampledIn));
    row("Covered by", names(g.coveredBy));
  }
  const w = wikiOf(f), aw = !!w && w === f.albumWiki;
  const gw = !w && g?.about ? String(g.about) : "";
  const xs = x?.song?.text ? x.song : null, xa = x?.artist?.text ? x.artist : null;
  // The article More from Wikipedia reads on: the song's or its album's,
  // else the artist's (as the TV's moreOf).
  const more = w ?? (xa?.wiki ? { title: xa.wiki, text: xa.from === "wikipedia" ? xa.text : "" } : null);
  const moreBtn = more?.title ? `
    <button type="button" class="nbabfind nbabmore" data-wikimore data-w="${esc(more.title)}" data-s="${esc(String(more.text ?? "").slice(0, 80))}">More from Wikipedia</button>
    <div class="nbabwm" data-wikimore-box></div>` : "";
  const block = (lbl, text, tail = "") => `
    <p class="nbablbl">${esc(lbl)}</p>
    <p class="nbabp">${esc(text)}</p>${tail}`;
  const wiki = w || gw ? block(aw ? `From Wikipedia, about the album ${w.album || w.title}` : gw ? "From Genius" : "From Wikipedia", w ? w.text : gw, w ? moreBtn : "") : "";
  const xsong = xs ? block("From Last.fm, about the song", xs.text) : "";
  const xart = xa ? block(`About the artist${xa.name ? ` ${xa.name}` : ""}, from ${xa.from === "wikipedia" ? "Wikipedia" : "Last.fm"}`, xa.text, w ? "" : moreBtn) : "";
  const xw = xa?.from === "wikipedia", xl = !!(xs || xa?.from === "lastfm");
  const dbs = [f ? "MusicBrainz" : "", w || xw ? "Wikipedia" : ""].filter(Boolean).join(" and ");
  const src = [dbs ? `From ${dbs}, open databases anyone can edit.` : "", g ? "From Genius, written by its readers." : "",
    xl ? "From Last.fm, written by its listeners." : ""].filter(Boolean).join(" ");
  return `
  <section class="nbabf">
    <p class="nbablbl">Song facts</p>${rows.length ? `
    <dl class="nbabdl">${rows.join("")}</dl>` : ""}${wiki}${xsong}${xart}${src ? `
    <p class="nbabnote">${esc(src)}</p>` : ""}
  </section>`;
}

// `looking` (2026-12-30): this is the house's first answer, from what it
// keeps, for a song never looked up; the full view is on its way and the
// bar's script puts its facts in this line's place (programs.js aboutOpen).
export function aboutView({ title, artist, stop = null, page = null, dj = null, ask, read = null, find = null, facts = null, genius = null, extra = null, looking = false }) {
  const song = cleanSongTitle(title) || "This song";
  const words = stop ? `
  <section class="nbabw">
    <p class="nbablbl">${esc(dj ? `${dj} · ${stop.label}` : stop.label)}</p>${stop.heading ? `
    <h3 class="nbabh">${esc(stop.heading)}</h3>` : ""}
    <p class="nbabp">${esc(stop.text)}</p>${page ? `
    <a class="nbabpage" href="${esc(page)}">Read the whole page on the Shelf${ON}</a>` : ""}
  </section>` : "";
  const items = Array.isArray(read?.items) ? read.items.filter((it) => /^[a-z0-9-]+(\/[a-z0-9-]+){2,8}$/.test(String(it?.id ?? ""))) : [];
  const more = items.length ? `
  <section class="nbabr" data-ab-read>
    <p class="nbablbl">Read more about ${esc(read.name)}</p>
    <ul class="nbabrl">${items.map((it) => `
      <li><a class="nbabri" href="https://www.theguardian.com/${esc(it.id)}" target="_blank" rel="noopener noreferrer">` +
    `<span class="nbabrt">${esc(it.title)}</span>` +
    `<span class="nbabrm">${esc([it.kind, "The Guardian", it.year, it.min ? `${it.min} min` : ""].filter(Boolean).join(" · "))}</span></a></li>`).join("")}
    </ul>
  </section>` : "";
  // The song's own pieces, then what another song's search found about its
  // artist (`also`, readfind.js). Under them, where the song stands: the
  // first button, a search waiting, nothing found, or FIND MORE (the owner,
  // 2026-12-08): one more search for a song that has pieces.
  const pieces = [...(find?.state === "found" ? find.items ?? [] : []), ...(find?.also ?? [])].filter((it) => /^https:\/\/[a-z0-9.-]+\//i.test(String(it?.url ?? "")));
  const button = (label, note) => `
    <button type="button" class="nbabfind" data-readfind data-t="${esc(title)}" data-a="${esc(artist)}" data-al="${esc(find.album ?? "")}">${label}</button>
    <p class="nbabnote" data-readfind-say role="status">${note}</p>`;
  const stands = find?.state === "asked" ? `
    <p class="nbabnote" role="status">The curator is searching the web for this song. A few minutes: open About this song again.</p>`
    : find?.state === "none" ? `
    <p class="nbabnote">The curator searched the web for this song and found nothing more worth listing.</p>`
    : find?.state === "ask" ? button("Find articles and interviews", "The curator searches the web for this song. It takes a few minutes, once.")
    : find?.state !== "found" ? ""
    : find.more === "ask" ? button("Find more", "The curator looks for what is left about the album and the artist. A few minutes.")
    : find.more === "asked" ? `
    <p class="nbabnote" role="status">The curator is searching for more. A few minutes: open About this song again.</p>`
    : find.more === "all" ? `
    <p class="nbabnote">That is all the curator found for this song.</p>`
    : find.more === "full" ? `
    <p class="nbabnote">Fifteen pieces is the most a song holds.</p>` : "";
  const web = pieces.length || stands ? `
  <section class="nbabr" data-ab-web>
    <p class="nbablbl">More on the web</p>${pieces.length ? `
    <ul class="nbabrl">${pieces.map((it) => `
      <li><a class="nbabri" href="${esc(it.url)}" target="_blank" rel="noopener noreferrer">` +
    `<span class="nbabrt">${esc(it.title)}</span><span class="nbabrm">${esc(it.line ?? it.source ?? "")}</span></a></li>`).join("")}
    </ul>
    <p class="nbabnote">Found by the house's curator searching the web. Each opens on its own site.</p>` : ""}${stands}
  </section>` : "";
  // The song's key for the web search rides the view, so the panel knows
  // which search this view has shown (the dot, readfind.js).
  const mark = /^[a-z0-9][a-z0-9-]{2,79}$/.test(String(find?.slug ?? "")) ? `<span hidden data-find-slug="${esc(find.slug)}"></span>` : "";
  return `${mark}<div class="nbabhead"><button type="button" class="nbabback" data-ab-back aria-label="Back to the song">${BACK}</button>` +
    `<h2 class="nbabt">About this song</h2></div>
  <div class="nbabsong"><p class="nbabs1">${esc(song)}</p>${artist ? `<p class="nbabs2">${esc(artist)}</p>` : ""}</div>${words}${factsView({ facts, genius, extra })}${looking ? `
  <section class="nbabf" data-ab-look><p class="nbabnote" role="status">Looking up this song…</p></section>` : ""}${more}${web}
  <div class="nbabask">
    <a class="nbabgo" href="${esc(ask.href)}" target="_blank" rel="noopener noreferrer">${ASK}Ask ${esc(ask.name)} about this song${OUT}</a>
    <p class="nbabnote">${esc(ask.name)} opens with the question typed, for you to send.${ask.name === "Claude"
      ? " It shows a caution note first: that is expected." : ""}</p>
  </div>`;
}
