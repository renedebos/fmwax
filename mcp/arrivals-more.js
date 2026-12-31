// MORE PLACES THAN ONE (New Arrivals, the owner, 2026-12-30: "are we
// selecting truly from the real pool of new releases or are we missing out on
// lots of records?"). Wikipedia's list of the year's albums is mostly acts
// well known enough for a page there. Measured that evening on albums the
// specialist press wrote about: 2 of 28 blues albums were on it, 3 of 16
// African, 0 of 7 reggae. So the house reads three more lists beside it:
//
//   hiphop — Wikipedia's "<year> in hip-hop": about 1,000 releases of 2026,
//            some 890 of them not on the big list
//   world  — the Transglobal World Music Chart, forty albums a month chosen
//            by radio programmers (its own site's feed): about 130 gained
//   reggae — Irie Ites, a German reggae magazine's album reviews (its feed):
//            about 45 gained
//
// ONLY WHERE WE MAY. The terms of each were read that evening. JazzWeek and
// Blues Beats forbid copying and are not read; nor is any site that tells
// Claude or other AI readers to stay out. The two sites are read by the feeds
// they publish for the purpose, once a week, and only an album's names are
// kept: artist, title, label and a day.
//
// A row is arrivals.js's own [day, artist, album, genre, label, page] with
// one more cell, the source. THE DAY of a world or reggae row is not the
// release: it is the day of the first chart or the review that named the
// album, so the album came out by then (a reissue long before). The slice
// writes it "by <day>", and `released` on search_tracks is the check, as ever.
import { MB_UA } from "./musicbrainz.js";

const DAY_MS = 24 * 60 * 60 * 1000;
export const MORE_STALE_MS = 7 * DAY_MS;
// A list that could not be read is asked again after six hours: none of these
// is what the DJ stands on.
const MORE_RETRY_MS = 6 * 60 * 60 * 1000;
const KEEP_DAYS = 400;
const TIMEOUT_MS = 8000;
const TRIED = "arrivals:more-tried";
export const moreKey = (id) => `arrivals:more:${id}`;
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

// The sources whose day is the day the album was named, not the day it came out.
export const BY_DAY = new Set(["world", "reggae"]);

const cut = (s, n) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const NAMED = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " " };
function unescape(s) {
  return String(s ?? "").replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z]{2,6}));/gi, (all, d, h, n) => {
    if (n) return NAMED[n.toLowerCase()] ?? all;
    const c = d ? Number(d) : parseInt(h, 16);
    return c > 0 && c <= 0x10ffff ? String.fromCodePoint(c) : "";
  });
}

// --- hip-hop, a wiki page --------------------------------------------------

const wiki = (s) => unescape(String(s ?? "").replace(/\{\{[^{}]*\}\}/g, "").replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
  .replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "").replace(/'{2,}/g, ""));

// The page's "Released albums": a table a month, whose name is in the heading
// above it; Day, Artist(s), Album, Record label(s), and a cell may span rows.
export function parseHipHop(wikitext, year) {
  const text = String(wikitext ?? "").replace(/<!--[\s\S]*?-->/g, "").replace(/<ref[^>]*\/>/gi, "").replace(/<ref[\s\S]*?<\/ref>/gi, "");
  const at = /^==\s*Released albums\s*==\s*$/mi.exec(text);
  if (!at) return [];
  const rest = text.slice(at.index + at[0].length), end = /^==[^=]/m.exec(rest);
  const rows = [];
  for (const part of (end ? rest.slice(0, end.index) : rest).split(/^(?====)/m)) {
    const month = MONTHS.indexOf(/^===\s*([a-z]+)/i.exec(part)?.[1]?.toLowerCase() ?? "");
    if (month < 0) continue;
    const held = []; // a spanning cell: { left, text } by column
    for (const block of part.split(/^\|-.*$/m).slice(1)) {
      const said = [];
      for (const line of block.split("\n")) {
        if (/^\|[}+]/.test(line)) { if (line[1] === "}") break; continue; }
        if (!/^[|!]/.test(line)) continue;
        for (const c of line.slice(1).split("||")) {
          const m = /^\s*((?:[a-z-]+\s*=\s*(?:"[^"]*"|[^\s|"]+)\s*)+)\|(?!\|)/i.exec(c);
          said.push({ span: Number(/rowspan\s*=\s*"?(\d+)/i.exec(m?.[1] ?? "")?.[1]) || 1, text: m ? c.slice(m[0].length) : c });
        }
      }
      if (!said.length) continue;
      const cells = [];
      for (let i = 0; i < 4; i++) {
        if (held[i]?.left > 0) { held[i].left -= 1; cells.push(held[i].text); continue; }
        const c = said.shift();
        if (c) held[i] = { left: c.span - 1, text: c.text };
        cells.push(c?.text ?? "");
      }
      const d = Number(/^\s*(\d{1,2})\s*$/.exec(wiki(cells[0]))?.[1]);
      const artist = cut(wiki(cells[1]), 120), album = cut(wiki(cells[2]), 160);
      if (!(d >= 1 && d <= 31) || !artist || !album) continue;
      const page = cut((/\[\[([^\]|#]+)/.exec(cells[1])?.[1] ?? "").replace(/_/g, " "), 120);
      rows.push([`${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`, artist, album, "hip-hop", cut(wiki(cells[3]), 80), page, "hiphop"]);
    }
  }
  return rows;
}

// --- the two feeds ---------------------------------------------------------

const inner = (xml, tag) => new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`).exec(xml)?.[1]?.replace(/^\s*<!\[CDATA\[([\s\S]*)\]\]>\s*$/, "$1") ?? "";
export function feedItems(xml) {
  return [...String(xml ?? "").matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, x]) => {
    const t = Date.parse(inner(x, "pubDate"));
    return { title: unescape(inner(x, "title")), day: Number.isFinite(t) ? dayOf(t) : null, body: inner(x, "content:encoded"),
      cats: [...x.matchAll(/<category>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/category>/g)].map((m) => unescape(m[1])) };
  }).filter((i) => i.day);
}

const sameKey = (r) => `${r[1]}|${r[2]}`.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}|]/gu, "");

// A month's chart is one item: "5. Artist · Album · Label [place last month]".
// An album stays for months: its day is the first chart that had it.
export function parseWorld(items) {
  const first = new Map();
  for (const it of [...items].sort((a, b) => (a.day < b.day ? -1 : 1))) {
    if (!/chart/i.test(it.title)) continue;
    const text = unescape(it.body.replace(/<br\s*\/?>|<\/p>|<hr\s*\/?>/gi, "\n").replace(/<[^>]+>/g, ""));
    for (const line of text.split("\n")) {
      const m = /^\s*\d{1,2}\.\s+(.+?)\s+·\s+(.+?)\s+·\s+(.+?)\s*(?:\[[^\]]*\]\s*)?$/.exec(line);
      if (!m || /^v\.?\s?a\.?$/i.test(m[1])) continue;
      const row = [it.day, cut(m[1], 120), cut(m[2], 160), "world music", cut(m[3], 80), "", "world"];
      if (!first.has(sameKey(row))) first.set(sameKey(row), row);
    }
  }
  return [...first.values()];
}

// A review is one item: "Artist “Album” (Label)". What it is filed under
// names the style: a reggae magazine reviews an afrobeats record too.
const FILED = ["reggae", "dub", "dancehall", "ska", "rocksteady", "afrobeats", "soul", "funk", "jazz", "hip hop"];
export function parseReggae(items) {
  const first = new Map();
  for (const it of items) {
    const m = /^\s*(.+?)\s*[“„"](.+)[”“"]\s*(?:\((.+)\))?\s*$/.exec(it.title);
    if (!m) continue;
    const filed = new Set(it.cats.map((c) => c.toLowerCase()));
    const styles = FILED.filter((s) => filed.has(s) || (s === "reggae" && filed.has("roots reggae"))).slice(0, 4);
    const row = [it.day, cut(m[1], 120), cut(m[2], 160), styles.join(", ") || "reggae", cut(m[3], 80), "", "reggae"];
    const had = first.get(sameKey(row));
    if (!had || had[0] > row[0]) first.set(sameKey(row), row);
  }
  return [...first.values()];
}

// --- reading them ----------------------------------------------------------

async function page(fetcher, url, accept) {
  const r = await fetcher(url, { headers: { "user-agent": MB_UA, accept }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  return r?.ok ? r : null;
}
async function feed(fetcher, url, pages, pauseMs) {
  const items = [];
  for (let p = 1; p <= pages; p++) {
    if (p > 1 && pauseMs > 0) await new Promise((r) => setTimeout(r, pauseMs));
    const r = await page(fetcher, p > 1 ? `${url}?paged=${p}` : url, "application/rss+xml");
    if (!r) return null;
    const got = feedItems(await r.text());
    items.push(...got);
    if (got.length < 10) break;
  }
  return items;
}

const WORLD_FEED = "https://www.transglobalwmc.com/category/charts/monthly-charts/feed/";
const REGGAE_FEED = "https://www.irieites.de/category/magazin/reviews/artist-longplayer/feed/";

// `years` are the window's (arrivals.js). A source's `name` is what the
// endless log and the slice's note call it.
export function moreSources(years) {
  return [
    ...years.map((y) => ({ id: `hiphop:${y}`, name: `Wikipedia's ${y} in hip-hop`, read: async (fetcher) => {
      const q = new URLSearchParams({ action: "parse", prop: "wikitext", format: "json", formatversion: "2", redirects: "1", page: `${y} in hip-hop` });
      const r = await page(fetcher, `https://en.wikipedia.org/w/api.php?${q}`, "application/json");
      const w = r ? (await r.json())?.parse?.wikitext : null;
      return typeof w === "string" ? parseHipHop(w, y) : null;
    } })),
    // Two pages are twenty months of charts: enough to know when an album
    // still on this month's was first there.
    { id: "world", name: "the Transglobal World Music Chart", read: async (fetcher, { pauseMs }) => {
      const items = await feed(fetcher, WORLD_FEED, 2, pauseMs);
      return items && parseWorld(items);
    } },
    // About eighty reviews a year, ten a page: eight pages the first time, and
    // one a week after, beside what is kept.
    { id: "reggae", name: "Irie Ites' reviews", adds: true, read: async (fetcher, { pauseMs, first }) => {
      const items = await feed(fetcher, REGGAE_FEED, first ? 8 : 1, pauseMs);
      return items && parseReggae(items);
    } },
  ];
}

async function keptMore(store, id) {
  try {
    const d = await store.get(moreKey(id));
    return d && Array.isArray(d.rows) && Number.isFinite(d.at) ? d : null;
  } catch { return null; }
}

// Every row the house holds from them. Never read here: a slice does not wait.
export async function moreLoad(store, years) {
  const got = await Promise.all(moreSources(years).map((s) => keptMore(store, s.id)));
  return got.flatMap((d) => d?.rows ?? []);
}

// One source's read, the one longest unread first, when it is a week old.
// → { source, ok, albums } or { source, ok: false, why }, or null when none is due.
export async function moreRefresh(store, fetcher, years, now = Date.now(), { pauseMs = 1500 } = {}) {
  let tried = {};
  try { const t = await store.get(TRIED); if (t && typeof t === "object") tried = t; } catch { /* as if none */ }
  const all = await Promise.all(moreSources(years).map(async (s) => ({ s, had: await keptMore(store, s.id) })));
  const due = all.filter(({ s, had }) => now - (had?.at ?? 0) > MORE_STALE_MS && !(now - (Number(tried[s.id]) || 0) < MORE_RETRY_MS))
    .sort((a, b) => (a.had?.at ?? 0) - (b.had?.at ?? 0))[0];
  if (!due) return null;
  const { s, had } = due;
  let rows = null;
  try { rows = await s.read(fetcher, { pauseMs, first: !had }); } catch { rows = null; }
  const from = dayOf(now - KEEP_DAYS * DAY_MS);
  let why = null;
  if (!rows || !rows.length) why = "not read";
  else {
    if (s.adds && had) {
      const by = new Map(rows.map((r) => [sameKey(r), r]));
      // The day kept is the first one: a second review does not make it newer.
      for (const r of had.rows) by.set(sameKey(r), r);
      rows = [...by.values()];
    }
    rows = rows.filter((r) => r[0] >= from);
    const still = (had?.rows ?? []).filter((r) => r[0] >= from).length;
    if (rows.length < still * 0.6) why = `only ${rows.length} albums, ${still} kept`;
  }
  if (why) {
    try { await store.put(TRIED, { ...tried, [s.id]: now }); } catch { /* tried again next time */ }
    return { source: s.name, ok: false, why };
  }
  rows.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  await store.put(moreKey(s.id), { at: now, rows });
  return { source: s.name, ok: true, albums: rows.length };
}
