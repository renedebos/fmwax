// THE ARRIVALS LIST (New Arrivals, the owner, 2026-12-05: "any suggestions
// for creating a new DJ", then "what's new across everything, with a broad
// list of styles"; of the list, "is there a list that can be loaded to make
// it faster?", and of when it is made, "does it have to be nightly? can it
// just on startup use the most recent list it has and then build the updated
// list at that time?").
//
// A DJ of new records cannot work from memory: the curator's stops before
// the records do. So the house keeps a list of the albums that came out, and
// a job for New Arrivals carries a slice of it, the way a roll call's slice
// rides with a job (rollcall.js). The list is Wikipedia's own "List of
// <year> albums": every notable album of the year in every style, each with
// its day, its label, and for about one in six its genre. Measured
// 2026-12-05: 2,098 albums of 2026 so far, about 180 a month; of twelve
// taken at random, ten were on Spotify under the same name and date.
//
// WHEN IT IS MADE. Never on a clock of its own. A year's page never read is
// read when a job first needs it; after that a page is read again only while
// New Arrivals plays, by the endless watch, when the house's copy is over a
// week old, and one year a look. A house away for a month starts on the old
// list and has the new one for its first top-up.
//
// WHERE IT LIVES: in the station object, not in the Worker. A year's pages
// are about 690 KB of wikitext, and reading them into rows took 10 to 80 ms
// of CPU on the Chromebook; a Worker's request has 10 ms on the free plan
// (looks.js saw what happens past it) and the try/catch around a slice does
// not catch being cut off. The object has 30 seconds (station.js, the plays'
// file stands on the same), so it reads Wikipedia, keeps the rows in its own
// storage and cuts the slice. The Worker asks for three dozen lines and gets
// them: `arrivalsOp` is the object's side, `arrivalsFor` and `arrivalsWatch`
// the Worker's.
//
// The list says what to look for; it is not the check. A row is an
// announcement as often as a release, a reissue sits beside a debut, and a
// title can find another record. `released` on search_tracks is the check
// (the brief), and the house counts it when the set lands (setcheck.js).
//
// THREE MORE LISTS stand beside it since 2026-12-30, for the music this one
// misses: hip-hop, world music and reggae (arrivals-more.js).
import { MB_UA } from "./musicbrainz.js";
import { BY_DAY, moreLoad, moreRefresh } from "./arrivals-more.js";
import { station } from "./station.js";
import { tuningOf } from "./tuning.js";
import { bitStyles, cleanStyles, styleBits, styleNames, styleTally, stylesOf } from "./arrivals-styles.js";

export const ARRIVALS_DJ = "new-arrivals";
export const ARRIVALS_STALE_MS = 7 * 24 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
// What "new" is: twelve months, and the season the brief leans on.
export const ARRIVALS_DAYS = { month: 31, season: 92, year: 365 };
const SLICE = 36;
const TIMEOUT_MS = 8000;
const keyOf = (year) => `arrivals:${year}`;
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const API = "https://en.wikipedia.org/w/api.php";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// A cell as plain words: no references, templates, links or italics.
function plain(s) {
  let t = String(s ?? "");
  // Most cells are a link and nothing else: each pass only where its mark is.
  if (t.includes("<")) {
    t = t.replace(/<ref[^>]*\/>/g, "").replace(/<ref[\s\S]*?<\/ref>/g, "").replace(/<!--[\s\S]*?-->/g, "")
      .replace(/<br\s*\/?>/g, " ").replace(/<[^>]+>/g, "");
  }
  for (let i = 0; i < 3 && t.includes("{{"); i++) t = t.replace(/\{\{[^{}]*\}\}/g, "");
  if (t.includes("[[")) t = t.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1");
  if (t.includes("''")) t = t.replace(/'{2,}/g, "");
  if (t.includes("&nbsp;")) t = t.replace(/&nbsp;/g, " ");
  return t.replace(/\s+/g, " ").trim();
}

// One page's albums: [day, artist, album, genre, label, page], oldest first.
// The tables are one a month; a row's day is the last date cell above it.
// `page` is the artist's own Wikipedia page where the list links one ("" where
// it does not): the styles of an album with no genre written are read there.
export function parseArrivals(wikitext, year) {
  const rows = [];
  let day = null, inTable = false, cells = null, page = "";
  const flush = () => {
    if (cells && day && cells.length >= 2 && cells[0] && cells[1]) {
      rows.push([day, cells[0].slice(0, 120), cells[1].slice(0, 160), (cells[2] ?? "").slice(0, 80), (cells[3] ?? "").slice(0, 80), page]);
    }
    cells = null; page = "";
  };
  for (const line of String(wikitext ?? "").split("\n")) {
    if (line.startsWith("{|")) { inTable = true; day = null; cells = null; continue; }
    if (!inTable) continue;
    if (line.startsWith("|}")) { flush(); inTable = false; continue; }
    if (line.startsWith("|-")) { flush(); cells = []; continue; }
    if (line.startsWith("|+")) continue;
    if (line.startsWith("!")) {
      const m = /\|\s*([A-Z][a-z]+)\s*<br\s*\/?>\s*(\d{1,2})\s*$/.exec(line);
      const at = m ? MONTHS.indexOf(m[1]) : -1;
      if (at >= 0) day = `${year}-${String(at + 1).padStart(2, "0")}-${String(m[2]).padStart(2, "0")}`;
      else if (/scope="col"/.test(line)) cells = null;
      continue;
    }
    if (line.startsWith("|") && cells) {
      if (/^\|\s*colspan=/.test(line)) { cells = null; continue; }
      // Four cells are the row: the fifth is the reference.
      if (cells.length < 4) {
        if (!cells.length) page = (/\[\[([^\]|#]+)/.exec(line)?.[1] ?? "").replace(/_/g, " ").trim().slice(0, 120);
        cells.push(plain(line.replace(/^\|\s?/, "")));
      }
    }
  }
  flush();
  return rows;
}

// `fetcher` is fetch, as the object has it: its calls are its own, not the
// Worker's fifty.
async function wikitext(fetcher, title) {
  const url = `${API}?action=parse&prop=wikitext&format=json&formatversion=2&redirects=1&page=${encodeURIComponent(title)}`;
  const r = await fetcher(url, { headers: { "user-agent": MB_UA, accept: "application/json" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!r?.ok) return null;
  const d = await r.json();
  return typeof d?.parse?.wikitext === "string" ? d.parse.wikitext : null;
}

// A year's albums, read now. Wikipedia keeps a year on one page until it
// grows too long and then on two halves the first page only names: both
// shapes are read. Null when the year could not be read whole.
export async function fetchArrivals(fetcher, year) {
  const base = await wikitext(fetcher, `List of ${year} albums`);
  if (base === null) return null;
  const halves = [...base.matchAll(/\[\[(List of \d{4} albums \([^\]|]+\))(?:\|[^\]]*)?\]\]/g)].map((m) => m[1])
    .filter((t, i, a) => t.startsWith(`List of ${year} albums (`) && a.indexOf(t) === i).slice(0, 4);
  let rows = parseArrivals(base, year);
  if (!rows.length && halves.length) {
    for (const t of halves) {
      const w = await wikitext(fetcher, t);
      if (w === null) return null;
      rows = rows.concat(parseArrivals(w, year));
    }
  }
  return rows.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
}

// The years a twelve-month window touches, newest first.
export function arrivalYears(now = Date.now()) {
  const a = new Date(now).getUTCFullYear(), b = new Date(now - ARRIVALS_DAYS.year * DAY_MS).getUTCFullYear();
  return a === b ? [a] : [a, b];
}

// `store` is the object's storage: get(key) and put(key, value), values as
// they are.
async function kept(store, year) {
  try {
    const d = await store.get(keyOf(year));
    return d && Array.isArray(d.rows) && Number.isFinite(d.at) ? d : null;
  } catch { return null; }
}

// A read that failed is not tried again for an hour, so a Wikipedia that is
// down costs the house one wait, not one every look and every job.
const RETRY_MS = 60 * 60 * 1000;
const TRIED = "arrivals:tried";
async function triedAt(store) {
  try { const t = await store.get(TRIED); return t && typeof t === "object" ? t : {}; } catch { return {}; }
}
async function markTried(store, year, now) {
  try { await store.put(TRIED, { ...(await triedAt(store)), [year]: now }); } catch { /* tried again next time */ }
}

// Read one year again and keep it. A read that fails, or comes back with far
// fewer albums than the house holds (a page blanked or half-loaded), keeps
// the old copy and says so.
export async function refreshYear(store, fetcher, year, now = Date.now()) {
  const old = await kept(store, year);
  let rows = null;
  try { rows = await fetchArrivals(fetcher, year); } catch { rows = null; }
  let got;
  if (!rows || !rows.length) got = { year, ok: false, why: "not read" };
  else if (old && rows.length < old.rows.length * 0.6) got = { year, ok: false, why: `only ${rows.length} albums, ${old.rows.length} kept` };
  else {
    await store.put(keyOf(year), { at: now, rows });
    got = { year, ok: true, albums: rows.length };
  }
  if (!got.ok) await markTried(store, year, now);
  return got;
}

// THE STYLES (the owner, 2026-12-05: "if the genre from spotify is weak can
// you use musicbrainz or other source?"). The list writes a genre for one
// album in six, and a search for a style's word finds little ("year:2026
// blues" gave Cage the Elephant). The act's own Wikipedia page names its
// styles in its opening box for about nine in ten of the rest (measured:
// 137 of 150 albums with none written), and Wikipedia hands over fifty
// pages' openings in one call, where MusicBrainz takes one act a second. So
// an album with no genre written takes its act's usual styles, read from the
// page the list links and kept beside the list: fifty acts a call, five
// calls a run, the newest albums first. An act whose page names none is
// asked again after a month.
//
// GENTLY. Wikipedia answered "too many requests" (429, come back in 46 s)
// to the eleventh call of a test that made them back to back (2026-12-05).
// So a run's calls are a second and a half apart (every call: a batch
// Wikipedia answers in parts is more than one, Codex's review), a run is
// five calls or a part or two over, two runs are five minutes apart at the
// least, and a run that is refused stops and waits the hour.
const STYLES_KEY = "arrivals:styles";
const STYLE_BATCH = 50, STYLE_CALLS = 5, STYLE_MISS_DAYS = 30;
const STYLE_PAUSE_MS = 1500, STYLE_GAP_MS = 5 * 60 * 1000;

// The genre line of a page's opening box, as up to four plain names.
export function pageStyles(text) {
  const m = /\|\s*genres?\s*=[ \t]*([^\n]*(?:\n(?!\s*(?:\||\}\}))[^\n]*)*)/i.exec(String(text ?? ""));
  if (!m) return "";
  // A box written on one line: the genre ends where the next field begins.
  let g = m[1].split(/\|\s*[a-z_ ]+=/i)[0];
  if (g.includes("<")) g = g.replace(/<ref[^>]*\/>/g, "").replace(/<ref[\s\S]*?<\/ref>/g, "").replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, " ");
  let names = [...g.matchAll(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g)].map((x) => x[1]);
  if (!names.length) {
    names = g.replace(/\{\{\s*(?:hlist|flat ?list|plain ?list|ubl|unbulleted list|nowrap)\s*\|?/gi, "").replace(/[{}*]/g, "").split(/[|,\n•·]/);
  }
  names = names.map((n) => n.replace(/'{2,}/g, "").replace(/\s+/g, " ").trim().toLowerCase()).filter((n) => n && n.length <= 40 && !n.includes("="));
  return [...new Set(names)].slice(0, 4).join(", ").slice(0, 80);
}

// The openings of up to fifty pages, by the title asked: the words, or null
// for a page that is not there. A title the answer was cut off before is
// left out, to be asked again. Throws when Wikipedia does not answer.
async function pageOpenings(fetcher, titles) {
  const text = new Map(), alias = new Map();
  let more = {}, whole = false;
  for (let i = 0; i < 3 && !whole; i++) {
    const q = new URLSearchParams({ action: "query", prop: "revisions", rvprop: "content", rvslots: "main", rvsection: "0", redirects: "1",
      format: "json", formatversion: "2", titles: titles.join("|"), ...more });
    const r = await fetcher(`${API}?${q}`, { headers: { "user-agent": MB_UA, accept: "application/json" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!r?.ok) throw new Error("the pages were not read");
    const d = await r.json();
    if (!d?.query) throw new Error("the pages were not read");
    for (const x of [...(d.query.normalized ?? []), ...(d.query.redirects ?? [])]) if (x?.from && x?.to) alias.set(x.from, x.to);
    for (const p of d.query.pages ?? []) {
      const c = p?.revisions?.[0]?.slots?.main?.content;
      if (typeof c === "string") text.set(p.title, c);
      else if (p?.missing || p?.invalid) text.set(p.title, null);
    }
    if (d.continue && typeof d.continue === "object") more = d.continue; else whole = true;
  }
  const out = {};
  for (const t of titles) {
    let k = t;
    for (let i = 0; i < 4 && alias.has(k); i++) k = alias.get(k);
    if (text.has(k)) out[t] = text.get(k);
    else if (whole) out[t] = null;
  }
  return out;
}

async function stylesKept(store) {
  try {
    const d = await store.get(STYLES_KEY);
    return { g: d?.g && typeof d.g === "object" ? d.g : {}, miss: d?.miss && typeof d.miss === "object" ? d.miss : {} };
  } catch { return { g: {}, miss: {} }; }
}

// One run of it: the acts of the window's albums with no genre written and
// no styles kept, the newest albums first. → { styles: read, found, left }
// (with `failed` when Wikipedia stopped answering), or null when none is due.
export async function stylesFill(store, fetcher, now = Date.now(), { pauseMs = STYLE_PAUSE_MS } = {}) {
  const lists = (await Promise.all(arrivalYears(now).map((y) => kept(store, y)))).filter(Boolean);
  if (!lists.length) return null;
  const from = dayOf(now - ARRIVALS_DAYS.year * DAY_MS), today = Math.floor(now / DAY_MS);
  const all = lists.flatMap((d) => d.rows);
  const { g, miss } = await stylesKept(store);
  const due = [...new Set(all.filter((r) => r[0] >= from && !r[3] && r[5]).sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0)).map((r) => r[5]))]
    .filter((t) => !(t in g) && !(today - (Number(miss[t]) || -1e9) < STYLE_MISS_DAYS));
  if (!due.length) return null;
  const tried = await triedAt(store);
  if (now - (Number(tried.styles) || 0) < RETRY_MS || now - (Number(tried.stylesRun) || 0) < STYLE_GAP_MS) return null;
  await markTried(store, "stylesRun", now);
  let read = 0, found = 0, failed = false, calls = 0;
  const paced = async (u, init) => {
    if (calls++ && pauseMs > 0) await new Promise((r) => setTimeout(r, pauseMs));
    return fetcher(u, init);
  };
  try {
    for (let i = 0; calls < STYLE_CALLS && i * STYLE_BATCH < due.length; i++) {
      const batch = due.slice(i * STYLE_BATCH, (i + 1) * STYLE_BATCH);
      const got = await pageOpenings(paced, batch);
      for (const t of batch) {
        if (!(t in got)) continue;
        const names = got[t] === null ? "" : pageStyles(got[t]);
        if (names) { g[t] = names; delete miss[t]; found += 1; } else miss[t] = today;
        read += 1;
      }
    }
  } catch { failed = true; }
  if (read) {
    // Only the acts the list still holds: the styles do not outlive their albums.
    const held = new Set(all.map((r) => r[5]).filter(Boolean));
    const keep = (o) => Object.fromEntries(Object.entries(o).filter(([t]) => held.has(t)));
    await store.put(STYLES_KEY, { g: keep(g), miss: keep(miss) });
  }
  if (failed) await markTried(store, "styles", now);
  return read || failed ? { styles: read, found, left: Math.max(0, due.length - read), ...(failed ? { failed: true } : {}) } : null;
}

// THE UPKEEP, one piece of work a run: a year's list read again when it is
// due, else (or when that read fails) a run of the styles, else one of the
// other lists (arrivals-more.js). Never two runs at once (the watch's look
// and a job's slice can both ask): the mark lapses by itself after two
// minutes. → what was done, or null.
const BUSY = "arrivals:busy", BUSY_MS = 2 * 60 * 1000;
export async function arrivalsUpkeep(store, fetcher, now = Date.now(), { pauseMs } = {}) {
  try { if (now - (Number(await store.get(BUSY)) || 0) < BUSY_MS) return null; } catch { /* as if free */ }
  try {
    await store.put(BUSY, now);
    // A year that would not be read does not hold the styles up: the list
    // kept still has albums to tell (seen 2026-12-05 with a year's page out of reach).
    const year = await arrivalsRefresh(store, fetcher, now);
    if (year?.ok) return year;
    // Then a run of the styles, and with none due one of the other lists.
    return (await stylesFill(store, fetcher, now, { pauseMs })) ?? (await moreRefresh(store, fetcher, arrivalYears(now), now, { pauseMs })) ?? year;
  } finally {
    try { await store.put(BUSY, 0); } catch { /* it lapses */ }
  }
}

// THE WATCH'S PART: while New Arrivals plays, one year whose copy is missing
// or over a week old is read again, the oldest copy first, unless a read of
// it failed inside the hour. → what was done, or null when nothing was due.
export async function arrivalsRefresh(store, fetcher, now = Date.now()) {
  const years = arrivalYears(now);
  const have = await Promise.all(years.map((y) => kept(store, y)));
  const tried = await triedAt(store);
  const due = years.map((y, i) => ({ y, at: have[i]?.at ?? 0 }))
    .filter((x) => now - x.at > ARRIVALS_STALE_MS && !(now - (Number(tried[x.y]) || 0) < RETRY_MS)).sort((a, b) => a.at - b.at)[0];
  if (!due) return null;
  return refreshYear(store, fetcher, due.y, now);
}

// The list as the house holds it: every album of the window's years.
// `build`: read a year the house never read (a job's first need of it),
// unless a read of it failed inside the hour.
export async function arrivalsLoad(store, fetcher, now = Date.now(), { build = false } = {}) {
  const years = arrivalYears(now);
  const tried = build ? await triedAt(store) : {};
  let rows = [], at = null;
  for (const y of years) {
    let d = await kept(store, y);
    if (!d && build && !(now - (Number(tried[y]) || 0) < RETRY_MS)) {
      // A slice is a help, never a condition: out of reach, the job goes without.
      try { if ((await refreshYear(store, fetcher, y, now)).ok) d = await kept(store, y); } catch { d = null; }
    }
    if (!d) continue;
    rows = rows.concat(d.rows);
    at = at === null ? d.at : Math.min(at, d.at);
  }
  return { rows, at };
}

const fold = (s) => String(s ?? "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").trim();
// NOT NEW, BY ITS TITLE: a reissue, an edition, a collection, a concert, a
// film's music. The list holds them beside the debuts.
const OLD_TITLE = /\b(deluxe|anniversary|remaster(ed)?|reissue|expanded|edition|redux|revisited|re-?recorded|greatest hits|best of|anthology|collection|essentials?|singles|b-sides|rarities|demos|outtakes|bootleg|archives?|live|in concert|unplugged|sessions?|soundtrack|score|original (cast|motion picture))\b|\(taylor's version\)/i;
// NOT FOR THIS DJ, BY ITS GENRE (the owner: "skip the extreme stuff, no
// classical, no free jazz"), where the list names one.
const OUT_GENRE = /\bclassical|opera\b|orchestral|soundtrack|film score|free jazz|free improvisation|avant-garde jazz|death metal|black metal|grindcore|deathcore|goregrind|brutal|harsh noise|noise music|power electronics|drone metal|funeral doom|comedy|spoken word|children/i;
// A style said in an ask, as the list's genre cell would say it.
const STYLES = [
  ["rock", /rock|indie|punk|shoegaze|grunge|emo|new wave|post-/], ["indie", /indie|shoegaze|dream pop|lo-fi|slowcore/], ["punk", /punk|hardcore|emo/],
  ["pop", /\bpop\b|synth-pop|k-pop|j-pop|dance-pop/], ["hip-hop", /hip[ -]?hop|\brap\b|trap|drill/], ["rap", /hip[ -]?hop|\brap\b|trap|drill/],
  ["r&b", /r&b|rhythm and blues|soul|funk/], ["soul", /soul|r&b|funk|gospel/], ["funk", /funk|soul/],
  ["country", /country|americana|bluegrass/], ["folk", /folk|singer-songwriter|americana/], ["americana", /americana|country|folk|bluegrass/],
  ["electronic", /electro|house|techno|ambient|dance|edm|idm|drum and bass|trance|synth/], ["dance", /dance|house|techno|disco|edm/],
  ["jazz", /jazz/], ["metal", /metal|doom|sludge|stoner/], ["latin", /latin|reggaeton|regional mexican|salsa|corrido|bachata|cumbia/],
  ["reggae", /reggae|dancehall|dub\b|ska/], ["african", /afro|amapiano|highlife/], ["afrobeats", /afro|amapiano/], ["blues", /blues/],
];

// The styles a slice crosses when none is asked for: one family each, as
// the brief's SHAPE names them.
const SPREAD = [/hip[ -]?hop|\brap\b|trap|drill/, /r&b|soul|funk|gospel/, /country|americana|bluegrass/, /folk|singer-songwriter/,
  /electro|house|techno|ambient|dance|edm|idm|drum and bass/, /jazz/, /latin|reggaeton|regional mexican|salsa|corrido|bachata|cumbia/,
  /reggae|dancehall|\bska\b/, /afro|amapiano|highlife/, /blues/, /\bpop\b|synth-pop|k-pop/, /metal|punk|hardcore/, /world music/];
// An ask the world chart may answer: its albums carry no style of their own.
const WORLD_ASK = /\b(african?|afro[a-z]*|amapiano|highlife|latin[ao]?|salsa|cumbia|brazil(ian)?|world|global|international)\b/;

// The same shuffle for the same seed, so a job's slice does not change
// between reads (rollcall.js's).
function shuffled(list, seed) {
  let h = 2166136261;
  for (const c of String(seed ?? "")) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const rnd = () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// An album's style: its own where the list writes one, else its act's.
const styler = (styles) => (r) => r[3] || (r[5] && typeof styles?.[r[5]] === "string" ? styles[r[5]] : "") || "";
// What an act mostly is: the first style named, or half of them.
const mostly = (words, re) => {
  const names = fold(words).split(", ").filter(Boolean);
  return names.length > 0 && (re.test(names[0]) || names.filter((n) => re.test(n)).length * 2 >= names.length);
};

// The albums a slice is cut from, and the ones the Tune page counts: inside
// the span, new, for this DJ, one an act. `shut`: a row to leave out besides.
function poolOf(rows, { now, recent, styleOf, avoid = [], shut = null }) {
  const today = dayOf(now), from = dayOf(now - (ARRIVALS_DAYS[recent] ?? ARRIVALS_DAYS.year) * DAY_MS);
  const played = new Set((avoid ?? []).map((s) => fold(String(s).split(" — ")[0].split(", ")[0])).filter(Boolean));
  const seen = new Set();
  // Not for this DJ: by the album's own genre at a word; by the act's usual
  // styles only when that is what the act mostly is (the first named, or
  // half of them), so one "death metal" among four does not hide a band.
  const out = (r) => (r[3] ? OUT_GENRE.test(r[3]) : mostly(styleOf(r), OUT_GENRE));
  return rows.filter((r) => {
    if (!Array.isArray(r) || r[0] > today || r[0] < from) return false;
    // A chart's or a review's day is not the release: too loose for a month.
    if (recent === "month" && BY_DAY.has(r[6])) return false;
    if (OLD_TITLE.test(r[2]) || out(r) || shut?.(r)) return false;
    if (/^various artists?$/i.test(r[1])) return false;
    const who = fold(r[1].split(/,| & | and /)[0]);
    if (!who || played.has(who) || seen.has(who)) return false;
    seen.add(who);
    return true;
  });
}

// A STYLE REFUSED IN THE WORDS ("endless, and no hip-hop tonight", the DJ's
// own example): it was read as a style asked for, and brought thirty of its
// albums (seen 2026-12-30). It leaves the slice, and the words.
const named = (name) => new RegExp(`(^|[^a-z])${name.replace(/[&-]/g, ".?")}([^a-z]|$)`);
const NAMES = STYLES.map(([n]) => n.replace(/[&-]/g, ".?")).join("|");
const REFUSED = new RegExp(`\\b(?:no|without|not|skip|except)\\s+(?:(?:any|more|much)\\s+)?(?:${NAMES})(?![a-z])(?:\\s*(?:or|nor|and|&)\\s*(?:no\\s+)?(?:${NAMES})(?![a-z]))*`, "g");
function withoutRefused(w) {
  const refused = [];
  const left = w.replace(REFUSED, (said) => { for (const [name, re] of STYLES) if (named(name).test(said)) refused.push(re); return " "; });
  return { w: left, refused };
}

// THE SLICE A JOB CARRIES: three dozen albums, never the whole list (a long
// list reads as a menu, rollcall.js). `rows` as arrivalsLoad gives them.
//   recent  — the "How new" dial: "month", "season", or "year" (the brief's
//             own: two in three from the last three months)
//   words   — the ask or the steer: a style named in it brings that style's
//             albums first
//   styles  — the acts' usual styles by their page (stylesFill), for the
//             albums the list writes no genre for
//             A row's seventh cell is the other list it came from
//             (arrivals-more.js); the year's own list has none.
//   fence   — the listener's Styles, { only } or { out } (arrivals-styles.js)
//   avoid   — songs played lately ("Artists — Title"): their acts stay out
//   seed    — keeps the slice the same for one job
// → { note, albums: ["2026-10-16 · Richard Thompson · Hippies, Thugs and Heroes · New West · folk rock"] } or null.
export function arrivalsSlice(rows, { now = Date.now(), recent = "year", words = "", avoid = [], seed = "", at = null, styles = null, fence = null } = {}) {
  if (!Array.isArray(rows) || !rows.length) return null;
  const season = dayOf(now - ARRIVALS_DAYS.season * DAY_MS);
  const styleOf = styler(styles);
  const { w, refused } = withoutRefused(fold(words));
  const asked = STYLES.filter(([name]) => named(name).test(w)).map(([, re]) => re);
  const near = WORLD_ASK.test(w);
  // THE LISTENER'S STYLES (tuning.js). A style named in the words wins over them.
  const picked = asked.length || near ? null : cleanStyles(fence);
  const only = picked?.only ? styleBits(picked.only) : 0, shut = picked?.out ? styleBits(picked.out) : 0;
  const pool = poolOf(rows, { now, recent, styleOf, avoid, shut: (r) => (shut && stylesOf(styleOf(r)).main & shut) || refused.some((re) => mostly(styleOf(r), re)) });
  if (!pool.length) return null;
  const fits = (r) => asked.some((re) => re.test(fold(styleOf(r))));
  const newer = (a, b) => (b[0] >= season) - (a[0] >= season);
  const mix = shuffled(pool, seed);
  // The hip-hop page names a thousand releases a year, most by acts few have
  // heard of: it widens an ask for hip-hop and never crowds a set of every style.
  const wide = (r) => r[6] === "hiphop";
  const pick = [];
  const take = (list, n) => { for (const r of list) { if (pick.length >= SLICE || n <= 0) break; if (!pick.includes(r)) { pick.push(r); n -= 1; } } };
  // A style asked for: its albums are most of the slice, the newest months
  // first, and a few others stay for the turn the brief asks of a set.
  if (only) {
    // The styles share the slice evenly, so sixty blues albums are not lost
    // under nine hundred of hip-hop; two of three from the last three months.
    const lines = bitStyles(only).map((s) => {
      const bit = styleBits([s.id]), mine = mix.filter((r) => stylesOf(styleOf(r)).any & bit);
      // The acts who are mostly this style before the ones who touch it.
      const aside = (r) => (stylesOf(styleOf(r)).main & bit ? 0 : 1), first = (a, b) => wide(a) - wide(b) || aside(a) - aside(b);
      const late = mine.filter((r) => r[0] >= season).sort(first), early = mine.filter((r) => r[0] < season).sort(first);
      const line = [];
      while (late.length || early.length) line.push(...late.splice(0, 2), ...early.splice(0, 1));
      return line;
    });
    for (let i = 0; pick.length < SLICE - 6 && lines.some((l) => i < l.length); i++) for (const l of lines) if (l[i]) take([l[i]], 1);
    // The few whose style nobody wrote are the DJ's to tell, and the world
    // chart's when Latin is wanted: it files its Latin albums under nothing else.
    take(mix.filter((r) => !styleOf(r)).sort(newer), Math.min(6, SLICE - pick.length));
    if (picked.only.includes("latin")) take(mix.filter((r) => r[6] === "world").sort(newer), Math.min(10, SLICE - pick.length));
  } else if (asked.length || near) {
    const filed = asked.length ? mix.filter(fits).sort(newer) : [];
    if (filed.some(wide)) take(filed.filter((r) => !wide(r)), 15);
    if (near) {
      take(filed, 20 - pick.length);
      take(mix.filter((r) => r[6] === "world").sort(newer), asked.length ? 10 : SLICE - 6);
    }
    take(filed, SLICE - 6 - pick.length);
  }
  // None asked for: two albums of each style, the newest months first. The
  // list is mostly rock, and a slice drawn blind had no jazz, blues or
  // African record in it (the first hour's, 2026-12-05), where the brief
  // wants six styles an hour and none more than a quarter of a set.
  else for (const re of SPREAD) take(mix.filter((r) => re.test(fold(styleOf(r)))).sort((a, b) => wide(a) - wide(b) || newer(a, b)), 2);
  // Two in three from the last three months, when the window is wider. Never
  // past the listener's fence.
  const rest = only ? [] : mix.filter((r) => !wide(r));
  take(rest.filter((r) => r[0] >= season), Math.ceil((SLICE * 2) / 3) - pick.length);
  take(rest.filter((r) => r[0] < season), SLICE - pick.length);
  take(rest, SLICE - pick.length);
  if (!only) take(mix, SLICE - pick.length);
  if (!pick.length) return null;
  pick.sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0));
  const age = Number.isFinite(at) ? Math.max(0, Math.round((now - at) / DAY_MS)) : null;
  const known = pool.filter((r) => styleOf(r)).length;
  const filed = asked.length ? pick.filter(fits).length : 0;
  const from3 = [["hiphop", "Wikipedia's hip-hop page"], ["world", "the Transglobal World Music Chart"], ["reggae", "Irie Ites' reviews"]]
    .filter(([id]) => pool.some((r) => r[6] === id)).map(([, name]) => name);
  return {
    note: `From the house's arrivals list (${pool.length} album${pool.length === 1 ? "" : "s"} out ${recent === "month" ? "in the last month" : recent === "season" ? "in the last three months" : "in the last twelve months"}` +
      `${age === null ? "" : age === 0 ? ", read today" : `, read ${age} day${age === 1 ? "" : "s"} ago`}; Wikipedia's list of the year's albums${from3.length ? `, with ${from3.join(", ")}` : ""}). ` +
      "Each line is day · artist · album · label · style. The style is the album's where the list writes one, and otherwise the act's usual " +
      "styles from its own page, which a new album may have left; a line with none is for you to tell. Pick from these first, a song or two an album. " +
      "The list is where to look, not the check: a line may be an announcement that slipped, a reissue, or a title that finds another record, " +
      "so keep only what `released` on search_tracks shows inside the window." +
      `${pick.some((r) => BY_DAY.has(r[6])) ? " A day written \"by\" is when a chart or a review first named the album, not its release: it may be older, or an old record issued again." : ""}` +
      `${pick.some((r) => r[6] === "world") ? " \"world music\" is the chart's own shelf, from Mali to Finland: tell the style and the country yourself." : ""}` +
      `${asked.length ? ` ${filed} of these are filed under the style asked for${known * 3 < pool.length ? "; the list knows a style for few of its albums yet, so search the rest of that style yourself" : ""}.` : ""}` +
      `${only ? ` The listener's Styles stand: ${pick.filter((r) => stylesOf(styleOf(r)).any & only).length} of these are filed under ${styleNames(picked.only, "or")}; ` +
        "one marked \"style unknown\", or \"world music\" alone, is in only if you know it fits." : ""}` +
      `${shut ? ` The listener's Styles stand: acts who are mostly ${styleNames(picked.out, "or")} are left out here, and are out for you too.` : ""}`,
    albums: pick.map((r) => [BY_DAY.has(r[6]) ? `by ${r[0]}` : r[0], r[1], r[2], r[4], styleOf(r) || (only ? "style unknown" : "")].filter(Boolean).join(" · ")),
  };
}

const COUNTS = "arrivals:counts", COUNTS_MS = 60 * 60 * 1000;
// THE OBJECT'S SIDE (station.js hands the three ops here, with its storage and
// its fetch): cut a job's slice, or do the watch's upkeep. `after` takes
// work that goes on once the answer is out: a slice is cut from the list as
// it stands and never waits for the upkeep it sets going (the owner: "use
// the most recent list it has… the list could be updated in the background"),
// which is also all the upkeep a house gets that only ever asks for sets.
export async function arrivalsOp(store, fetcher, op, args = {}, now = Date.now(), { after = null, pauseMs } = {}) {
  if (op === "arrivals-refresh") return { ok: true, did: await arrivalsUpkeep(store, fetcher, now, { pauseMs }) };
  // THE TUNE PAGE'S NUMBERS: how many albums each style has in each span.
  // Counted from the lists as they stand (never read here), once an hour.
  if (op === "arrivals-counts") {
    try { const had = await store.get(COUNTS); if (had?.spans && now >= had.at && now - had.at < COUNTS_MS) return { ok: true, spans: had.spans }; } catch { /* counted now */ }
    const { rows: listed } = await arrivalsLoad(store, fetcher, now);
    const rows = listed.concat(await moreLoad(store, arrivalYears(now)));
    if (!rows.length) return { ok: true, spans: null };
    const styleOf = styler((await stylesKept(store)).g);
    const spans = Object.fromEntries(Object.keys(ARRIVALS_DAYS).map((recent) => [recent, styleTally(poolOf(rows, { now, recent, styleOf }).map(styleOf))]));
    try { await store.put(COUNTS, { at: now, spans }); } catch { /* counted again next time */ }
    return { ok: true, spans };
  }
  if (op === "arrivals-slice") {
    const { rows: listed, at } = await arrivalsLoad(store, fetcher, now, { build: true });
    // The list's own row first: an act on both is taken as the list has it.
    const rows = listed.concat(await moreLoad(store, arrivalYears(now)));
    const { g } = await stylesKept(store);
    const slice = arrivalsSlice(rows, { now, at, styles: g, recent: String(args.recent ?? "year"), words: String(args.words ?? "").slice(0, 500),
      fence: cleanStyles(args.fence), avoid: Array.isArray(args.avoid) ? args.avoid.slice(0, 600) : [], seed: String(args.seed ?? "").slice(0, 200) });
    if (after && rows.length) after(arrivalsUpkeep(store, fetcher, now, { pauseMs }).catch(() => null));
    return { ok: true, slice };
  }
  return { ok: false, code: "bad-request" };
}

// THE WORKER'S SIDE. A JOB'S, A REQUEST'S OR get_dj'S SLICE: only New
// Arrivals has one. The "How new" dial as it stands narrows it (tuning.js).
// Null for anyone else, and when the house has no list and could not read
// one: a slice is a help, never a condition.
export async function arrivalsFor(env, djKey, { words = "", avoid = [], seed = "", now = Date.now() } = {}) {
  if (djKey !== ARRIVALS_DJ || !env?.STATION) return null;
  try {
    const t = tuningOf(env, ARRIVALS_DJ);
    // Tune's own steer (routes.js) says the tuning back, the styles' names
    // with it: that is the fence, not a style asked for in words.
    words = String(words ?? "").replace(/New tuning from the listener: [^]*?Follow get_dj's tuning for New Arrivals\./g, " ").trim();
    const got = await station(env, "arrivals-slice", { now, recent: t.recent ?? "year", ...(t.styles ? { fence: t.styles } : {}), words, avoid, seed });
    return got?.ok && got.slice?.albums?.length ? got.slice : null;
  } catch { return null; }
}

// The Tune page's numbers (arrivalsOp's "arrivals-counts"), or null: a page
// goes out without them sooner than it waits.
export async function arrivalsCounts(env, waitMs = 1500) {
  if (!env?.STATION) return null;
  let t = null;
  try {
    const got = await Promise.race([station(env, "arrivals-counts", { now: Date.now() }, { unbudgeted: true }), new Promise((r) => { t = setTimeout(r, waitMs, null); })]);
    return got?.ok ? got.spans ?? null : null;
  } catch { return null; } finally { clearTimeout(t); }
}

// The watch's look (endless.js): → the year read again ({ year, ok, … }) or
// the styles read ({ styles, found, left }), or null when nothing was due.
export async function arrivalsWatch(env, now = Date.now()) {
  if (!env?.STATION) return null;
  const got = await station(env, "arrivals-refresh", { now });
  return got?.ok ? got.did ?? null : null;
}
