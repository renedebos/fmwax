// STYLES FOR NEW ARRIVALS (the owner, 2026-12-30: "a way to select or deselect
// certain genres within that new arrivals dj"; design A of the canvas "Styles
// for New Arrivals"). Thirteen styles on the DJ's Tune: play ONLY the ones
// picked, or LEAVE OUT the ones picked; none picked is every style, the DJ's
// own. It is called Styles because New Arrivals has a dial named Genres, how
// far the set wanders.
//
// Kept beside the DJ's dials (tuning.js) as { only: [ids] } or { out: [ids] }.
// The house cuts the arrivals slice by it (arrivals.js) and the DJ is told it
// as a fence (tuning.js); no machine can count a song's style when a set lands.
//
// The order is the tiles' own, the styles with the most new albums first, and
// an album may be in more than one. African and world music are one tile: the
// world chart names no country, so a tile for African alone would miss most of it.
// "Blues rock" is rock and "jazz rap" hip-hop: counted as blues, most of the
// blues of 2026 was hard rock bands (seen on the real list, 2026-12-30).
export const STYLES = [
  { id: "hiphop", name: "Hip-hop", re: /hip[ -]?hop|\brap\b|\btrap\b|\bdrill\b/ },
  { id: "rock", name: "Rock & indie", re: /rock(?!steady)|indie|shoegaze|grunge|new wave|post-|dream pop|slowcore|\bemo\b(?! rap)/ },
  { id: "pop", name: "Pop", re: /\bpop\b|synth-?pop|k-pop|j-pop/ },
  { id: "punk", name: "Punk & metal", re: /\bpunk|hardcore(?! hip)|metal|\bdoom\b|sludge|stoner/ },
  { id: "electronic", name: "Electronic", re: /electro|\bhouse\b|techno|ambient|\bdance\b|\bedm\b|\bidm\b|drum and bass|trance|synth|disco/ },
  { id: "folk", name: "Folk", re: /folk|singer-songwriter/ },
  { id: "soul", name: "R&B, soul & funk", re: /r&b|rhythm and blues|soul|funk|gospel/ },
  { id: "world", name: "African & world", re: /\bafr|amapiano|highlife|mbalax|world music/ },
  { id: "country", name: "Country", re: /country|americana|bluegrass/ },
  { id: "reggae", name: "Reggae", re: /reggae(?!ton)|dancehall|\bdub\b|\bska\b|rocksteady/ },
  { id: "jazz", name: "Jazz", re: /jazz(?![ -]?rap)/ },
  { id: "blues", name: "Blues", re: /(?<!rhythm and )blues(?![ -]?rock)/ },
  { id: "latin", name: "Latin", re: /\blatin|reggaeton|regional mexican|salsa|corrido|bachata|cumbia/ },
];
const BIT = Object.fromEntries(STYLES.map((s, i) => [s.id, 1 << i]));
export const ALL_STYLES = (1 << STYLES.length) - 1;
export const styleBits = (ids) => (ids ?? []).reduce((m, id) => m | (BIT[id] ?? 0), 0);
export const bitStyles = (bits) => STYLES.filter((s) => bits & BIT[s.id]);

const fold = (s) => String(s ?? "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").trim();
const bitsOf = (t) => STYLES.reduce((m, s) => (s.re.test(t) ? m | BIT[s.id] : m), 0);

// An album's styles from its style words ("indie folk, country"): `any`, every
// tile it is in, and `main`, the tiles it is mostly in (its first name, or half
// of its names). PLAY ONLY reads `any`, so nothing that may belong is lost;
// LEAVE OUT reads `main`, so one "hip hop" among four does not hide a soul singer.
export function stylesOf(words) {
  const names = fold(words).split(/\s*[,/;]\s*/).filter(Boolean);
  const each = names.map(bitsOf);
  let any = 0, main = 0;
  for (const s of STYLES) {
    const n = each.filter((b) => b & BIT[s.id]).length;
    if (!n) continue;
    any |= BIT[s.id];
    if (each[0] & BIT[s.id] || n * 2 >= names.length) main |= BIT[s.id];
  }
  return { any, main };
}

// What may be kept: known styles in the tiles' order. Every style picked, or
// none, is no choice at all.
export function cleanStyles(v) {
  for (const how of ["only", "out"]) {
    if (!Array.isArray(v?.[how])) continue;
    const ids = STYLES.filter((s) => v[how].includes(s.id)).map((s) => s.id);
    return ids.length && ids.length < STYLES.length ? { [how]: ids } : null;
  }
  return null;
}

// "Jazz", "Jazz and Blues", "Jazz, Blues and Latin".
export function styleNames(ids, join = "and") {
  const n = STYLES.filter((s) => ids.includes(s.id)).map((s) => s.name);
  return n.length < 2 ? n[0] ?? "" : `${n.slice(0, -1).join(", ")} ${join} ${n.at(-1)}`;
}
export const stylesShort = (v) => (v?.only ? `only ${styleNames(v.only)}` : v?.out ? `no ${styleNames(v.out, "or")}` : "");

// The albums of one span, counted: [[any, main, how many], …], enough for a
// page to count any choice by itself.
export function styleTally(words) {
  const by = new Map();
  for (const w of words) {
    const { any, main } = stylesOf(w), k = `${any}|${main}`;
    const had = by.get(k);
    if (had) had[2] += 1; else by.set(k, [any, main, 1]);
  }
  return [...by.values()].sort((a, b) => b[2] - a[2]);
}

// The choice as the Tune row says it when the page goes out.
export const stylesRow = (v) => (v?.only ? bitStyles(styleBits(v.only)).map((s) => s.name).join(", ")
  : v?.out ? `No ${bitStyles(styleBits(v.out)).map((s) => s.name).join(", ")}` : "All styles");

// WHAT THE CHOICE COMES TO, in words, for the script of both Tune pages (the
// TV's and the phone's), said again at every press.
//   tally: a styleTally or null · how: "only" | "out" · bits: the picked tiles
//   span: "month" | "season" | "year" · year: the year's tally, for the advice
//   → { n (null when not known), line, row, short, warn }
export const STYLES_JS = `
  function stCount(tally, how, bits) {
    if (!tally) return null;
    return tally.reduce(function (n, t) { return n + (!bits || (how === "out" ? !(t[1] & bits) : t[0] & bits) ? t[2] : 0); }, 0);
  }
  function stSay(names, tally, how, bits, span, year) {
    var mine = names.filter(function (x, i) { return bits & (1 << i); }), k = mine.length;
    if (!k || k === names.length) return { n: null, line: "All styles", row: "All styles", short: "All styles", warn: "" };
    var said = k < 2 ? mine[0] : mine.slice(0, -1).join(", ") + " and " + mine[k - 1];
    var n = stCount(tally, how, bits), num = n === null ? "" : n.toLocaleString("en-US");
    var albums = n === null ? "" : num + " new album" + (n === 1 ? "" : "s") + (span === "month" ? " this month" : span === "season" ? " in three months" : "");
    var warn = "";
    if (n !== null && n < 20) {
      var hours = Math.round(n / 11), more = span === "year" ? null : stCount(year, how, bits);
      warn = (n < 6 ? (n ? "That is only a few songs." : "Nothing on the house\\u2019s list.") : "That is about " + (hours < 2 ? "an hour" : hours + " hours") + " of music.") +
        (more > n ? " Set How new to The year for " + more.toLocaleString("en-US") + "." : " The DJ also looks beyond the list.");
    }
    return how === "out"
      ? { n: n, line: "Everything but " + said, row: "No " + mine.join(", "), short: k < 2 ? "No " + said : k + " left out", warn: warn }
      : { n: n, line: "Only " + said + (albums ? " \\u00b7 " + albums : ""), row: mine.join(", "),
        short: "Only " + (k < 2 ? said : k) + (num ? " \\u00b7 " + num + " album" + (n === 1 ? "" : "s") : ""), warn: warn };
  }`;
