// TUNING A DJ (MC-32, tasks/mc32-dj-tuning.md). A listener moves a DJ's
// dials (djs.js TUNE) and the DJ stays that way until they move them back.
// A DJ is a writer, not a machine with knobs, so a dial becomes two things:
// WORDS the curator reads, in get_dj and on every job for that DJ, and where
// a machine can count it, a RULE the house checks before a set lands (same
// artist, into setcheck's spacing). The words carry counts per hour: the
// word trial of 2026-10-23 (tasks/mc32-trial/) found "8 or 9 in an hour"
// held where "about half" alone drifted.
//
// Kept in the house's settings store as one page setting, DJ_TUNING: a JSON
// object of DJ key -> the dials moved off their own stop. Only moved dials
// are kept; a DJ with none is not in it.
import { PERSONAS, TUNE } from "./djs.js";
import { houseDay } from "./voice.js";
import { cleanStyles, styleNames, stylesShort } from "./arrivals-styles.js";

export const TUNING_SETTING = "DJ_TUNING";
export const TUNING_MAX = 2000;
const SAME = ["any", "sometimes", "rarely"];
const NOTES = ["short", "long"];
// The year on the house's own calendar (HOUSE_TZ), so "now" turns at its
// midnight, not at UTC's. A zone that is none is UTC here: a misspelt one
// must not close the Tune page.
export function thisYear(env = null) {
  try { return Number(houseDay(env).slice(0, 4)); } catch { return new Date().getUTCFullYear(); }
}

// YEARS UP TO "NOW" (2026-12-24). The top of a range on a track that ends
// "now" is kept as the word when it is the current year, and becomes a year
// only where it is read (yearsAt): kept as a number, "2000 to now" set in
// 2026 shut 2027's records out from New Year's Day.
// WHAT WAS KEPT BEFORE THAT: a NUMBER of 2026 or later is "now", for good.
// The dials began in October 2026 and the page called that top "now", so
// that is what was set, however late a house takes this version or if it
// never saves again. A listener who wanted 2026 as the end cannot be told
// apart; they get newer records too, the page says "now", and one move of
// the slider ends it at 2026. The other reading would shut new records out
// without a word. So a set end of 2026 or later, chosen once that year is
// past, is kept as TEXT ("2026"), which is never read as "now".
const FIRST_NOW = 2026;
function yearTop(b, d) {
  if (!d.open) return Number(b);
  if (b === "now" || Number(b) === d.track[1] || (typeof b === "number" && b >= FIRST_NOW)) return "now";
  return Number(b) >= FIRST_NOW ? String(b) : Number(b);
}
// A kept range as two years, "now" being this year.
const yearsAt = (v, d) => [v[0], v[1] === "now" ? d.track[1] : Number(v[1])];

// What the panel shows: a dial's name and its stops' names.
const STOP_NAMES = {
  hits: { none: "None", few: "A few", half: "Half", mostly: "Mostly" },
  landmarks: { half: "Half", mostly: "Mostly" },
  albums: { deep: "Deep", mixed: "Mixed", classics: "Classics" },
  same: { any: "Any", sometimes: "Sometimes", rarely: "Rarely" },
  stay: { only: "Only", mostly: "Mostly", wander: "Wander" },
  mood: { hour: "The hour", morning: "Morning", room: "Room", late: "Small hours" },
  career: { early: "Early", all: "All of it", late: "Late" },
  live: { none: "None", some: "Some", lots: "Lots" },
  order: { mixed: "Mixed", order: "In order" },
  notes: { short: "Short", long: "Long read" },
  drift: { close: "Close", drift: "Drift", anywhere: "Anywhere" },
  recent: { month: "This month", season: "Three months", year: "The year" },
};
const DIAL_NAMES = { years: "Years", hits: "Hits", landmarks: "Landmarks", albums: "Albums", same: "Same artist",
  mood: "Mood", career: "Career", live: "Live takes", order: "Order", notes: "Notes", drift: "Genres", recent: "How new", styles: "Styles" };

// A kept set's notes start on the house's default (requests.notes).
const notesOwn = (env) => (env?.REQUEST_NOTES === "long" ? "long" : "short");

// A DJ's dials, resolved: every dial with its stops, its own stop, its name.
export function dialsOf(key, env = null) {
  return (TUNE[key] ?? []).map((d) => {
    const kind = d.as ?? d.id;
    if (d.id === "years") {
      const track = d.track.map((y) => (y === "now" ? thisYear(env) : y));
      return { id: "years", kind, name: DIAL_NAMES.years, track, open: d.track[1] === "now" };
    }
    // Not a slider: which styles (arrivals-styles.js).
    if (d.id === "styles") return { id: "styles", kind, name: DIAL_NAMES.styles };
    const stops = d.id === "same" ? SAME : d.id === "notes" ? NOTES : d.stops;
    const own = d.id === "notes" ? notesOwn(env) : d.own;
    const name = d.id === "stay" ? `Stay in ${d.in}` : DIAL_NAMES[kind];
    return { id: d.id, kind, name, stops, own, labels: stops.map((s) => STOP_NAMES[kind]?.[s] ?? s), ...(d.in ? { in: d.in } : {}) };
  });
}

// Only what this DJ's dials allow, and only what is off its own stop.
export function cleanTuning(key, raw, env = null) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  for (const d of dialsOf(key, env)) {
    const v = raw[d.id];
    if (d.id === "years") {
      if (!Array.isArray(v) || v.length !== 2) continue;
      const a = Number(v[0]), top = yearTop(v[1], d), b = yearsAt([a, top], d)[1];
      if (!Number.isInteger(a) || !Number.isInteger(b) || a > b || a < d.track[0] || b > d.track[1]) continue;
      if (a === d.track[0] && b === d.track[1]) continue;
      out.years = [a, top];
    } else if (d.id === "styles") {
      const picked = cleanStyles(v);
      if (picked) out.styles = picked;
    } else if (d.stops.includes(v) && v !== d.own) out[d.id] = v;
  }
  return out;
}

// Every tuned DJ, as the store has it; anything it cannot use is left out.
export function readTuning(env) {
  let raw = env?.[TUNING_SETTING];
  if (!raw) return {};
  try { if (typeof raw === "string") raw = JSON.parse(raw); } catch { return {}; }
  if (!raw || typeof raw !== "object") return {};
  const out = {};
  for (const key of Object.keys(TUNE)) {
    const t = cleanTuning(key, raw[key], env);
    if (Object.keys(t).length) out[key] = t;
  }
  return out;
}
export const tuningOf = (env, key) => readTuning(env)[key] ?? {};

// The setting as it would be stored with this DJ's dials changed (or reset,
// with {}), or null when no DJ is tuned any more.
export function tuningWith(env, key, values) {
  const all = readTuning(env);
  const t = cleanTuning(key, values, env);
  if (Object.keys(t).length) all[key] = t; else delete all[key];
  if (!Object.keys(all).length) return null;
  const json = JSON.stringify(all);
  if (json.length > TUNING_MAX) throw new Error("too much tuning to keep");
  return json;
}

// THE WORDS. One line per moved dial, under a head that says what wins.
// WHAT A HIT IS, SAID ONCE AND COUNTED (the owner, 2026-10-24, after Soul
// tuned to "a few hits" played four big chart records in eleven songs:
// "tighten the hits selection"). A hit is any record on a national chart,
// pop or R&B, so the soul and R&B hits count too, and the stop is a ceiling
// to count against, scaled to a 45-minute batch.
const HIT_IS = "A hit is any record that reached a national chart, pop or R&B, in the US or the UK, or an act's best-known song.";
const HITS = {
  none: `HITS: none. ${HIT_IS} No hit at all: album tracks, B-sides and the second rank only.`,
  few: `HITS: a few, counted. ${HIT_IS} At most 3 in an hour of 16 to 18 songs, so at most 2 in a 45-minute batch; every other song never charted: album tracks, B-sides, the second rank. Count the hits before you send the set.`,
  half: `HITS: about half, counted. ${HIT_IS} 8 or 9 in an hour of 16 to 18 songs, 5 or 6 in a 45-minute batch; every other song never charted. Count the hits before you send the set.`,
  mostly: `HITS: mostly. ${HIT_IS} 12 to 14 in an hour of 16 to 18 songs; the rest are the bench behind them.`,
};
const LANDMARKS = {
  mostly: "LANDMARKS: mostly. In an hour, about three songs in four are the records the fence is known for; the rest show why they happened or what they made possible.",
};
const ALBUMS = {
  deep: "ALBUMS: deep. Albums a fan might not own: never a record that was on every shelf of its day.",
  classics: "ALBUMS: the classics. Mostly the albums the era is known for, the ones on every shelf; a deeper one at most once an hour.",
};
const SAME_WORDS = {
  any: "SAME ARTIST: runs are welcome. An act may come back within the hour, and two songs in a row by one act is fine.",
  sometimes: "SAME ARTIST: never two songs in a row by one act, and no act more than twice an hour.",
  rarely: "SAME ARTIST: never two songs in a row by one act, and no act more than once an hour.",
};
const MOOD = { morning: "THE MORNING", room: "THE ROOM", late: "THE SMALL HOURS" };
// GENRE DRIFT (the owner, 2026-10-27): how far the genre moves from one song
// to the next, for a DJ with no genre of their own. Counted per hour, as the
// word trial found holds; the house cannot count genres, so words only.
const DRIFT = {
  close: "GENRES: close. The set stays in one family of music, set by the first song or the request (indie and " +
    "alternative rock; soul, R&B and hip-hop; folk, country and Americana): all 16 to 18 songs in an hour come from it, " +
    "and a top-up stays in the family of the list it joins. The years and everything else still vary; the genre does not.",
  drift: "GENRES: drift. Each song is a neighbour in genre of the one before it, so the set moves slowly: 3 or 4 turns " +
    "of genre in an hour of 16 to 18 songs, never a jump across the map (folk to Americana to country rock to soul, " +
    "never folk to techno). A top-up starts next to the song it follows.",
  anywhere: "GENRES: anywhere. Contrast on purpose: the next song may come from any genre, at least 5 genres in an hour " +
    "of 16 to 18 songs.",
};
// HOW NEW (New Arrivals, the owner, 2026-12-05): the window the brief's
// twelve months narrows to. The house's slice of the arrivals list narrows
// with it (arrivals.js), and the rule it counts (tunedSpacing).
const RECENT = {
  month: "HOW NEW: this month. Only albums that came out in the last 31 days, every song; check each one's `released`.",
  season: "HOW NEW: three months. Only albums that came out in the last three months, every song; check each one's `released`.",
};
// STYLES (New Arrivals, the owner, 2026-12-30: "get new arrivals to play only
// within one or a selection of genres"). The house cuts the arrivals slice by
// it (arrivals.js); no machine can hear a style, so the fence is in words. A
// list run dry stays inside the fence: a second song off an album first.
function stylesWords(v) {
  if (v.out) {
    return `STYLES: no ${styleNames(v.out, "or")}. Not one song in ${v.out.length > 1 ? "those styles" : "that style"}, on any batch; an act who only touches ` +
      `${v.out.length > 1 ? "one of them" : "it"} may stay with a song that is not. The brief's spread runs across the styles left.`;
  }
  const many = v.only.length > 1;
  return `STYLES: only ${styleNames(v.only)}. A fence: every song is truly ${many ? "in one of these" : "in this style"}, going by the song and not only the act. ` +
    "The brief's six styles an hour, its quarter-of-a-set limit and its rule on two in a row from one style give way, and a GENRES line moves only inside the fence. " +
    `${many ? "Share the set about evenly between them where the new albums allow. " : ""}` +
    "Leave out a song whose style you cannot tell. When the arrivals run short, search for more new albums in the fence, then take a second song from an album already used; never go outside it to fill a set.";
}
const RECENT_DAYS = { month: 31, season: 92 };
function lineFor(d, v) {
  switch (d.id) {
    case "years": {
      const [a, b] = yearsAt(v, d);
      return `YEARS: only music recorded from ${a} to ${b} (when the music was made, not when it was issued).`;
    }
    case "hits": return (d.kind === "landmarks" ? LANDMARKS : d.kind === "albums" ? ALBUMS : HITS)[v] ?? null;
    case "same": return SAME_WORDS[v];
    case "stay": {
      const x = d.in === "the genre" ? "THE GENRE ASKED FOR" : d.in.toUpperCase();
      const y = d.in === "the genre" ? "that genre" : d.in;
      return v === "only" ? `STAY IN ${x}: strictly. Only records the people who made ${y} would call theirs; nothing from the genres either side of it.`
        : v === "mostly" ? `STAY IN ${x}: mostly. About one song in five, 3 or 4 in an hour, comes from the genres either side of it; the rest is ${y} itself.`
        : `STAY IN ${x}: follow the music. Start in ${y}; up to half the set, 8 or 9 songs in an hour, may come from the genres before, after and beside it, wherever its records lead.`;
    }
    case "mood": return `MOOD: always ${MOOD[v]}, whatever the hour; the hour no longer picks the mood. Say so in the set's first line.`;
    case "career": return v === "early"
      ? "CAREER: the early years only: the first third of the artist's recording career, by when the music was made. Say in the set's first line where you drew the line."
      : "CAREER: the late years only: the last third of the artist's recording career, up to their latest record. Say in the set's first line where you drew the line.";
    case "live": return v === "none" ? "LIVE TAKES: none. Studio recordings only."
      : "LIVE TAKES: lots. In an hour of 16 to 18 songs, 5 or 6 are live recordings: the concert albums, live B-sides and radio sessions.";
    case "order": return v === "order"
      ? "ORDER: in order. The career from the first record to the latest, by when the music was made, instead of early beside late; a top-up carries on from where the list ends and never goes back to the start."
      : "ORDER: mixed, not in order: the fence's records side by side for contrast, never two from one year in a row.";
    case "drift": return DRIFT[v] ?? null;
    case "recent": return RECENT[v] ?? null;
    case "styles": return stylesWords(v);
    default: return null; // notes: the Ask form's default, nothing to curate by
  }
}
export function tuningWords(env, key) {
  const t = tuningOf(env, key);
  const lines = dialsOf(key, env).filter((d) => t[d.id] !== undefined).map((d) => lineFor(d, t[d.id])).filter(Boolean);
  if (!lines.length) return null;
  const name = PERSONAS[key]?.name ?? key;
  return `THE LISTENER'S TUNING FOR ${name.toUpperCase()}, set on the DJ's page and kept until they change it. ` +
    "Each line REPLACES what the brief says on that point, even where the brief says never: it is the listener's own " +
    "choice about this DJ, so the taste rules give way to it here. Everything else in the brief stands, and words in a " +
    "request still win over a line here (THE SUBJECT WINS).\n- " + lines.join("\n- ");
}

// A tuning in a few words, for the page's line and a steer's direction.
const SHORT = {
  hits: { none: "no hits", few: "a few hits", half: "about half hits", mostly: "mostly hits" },
  landmarks: { mostly: "mostly landmarks" },
  albums: { deep: "deep albums", classics: "the classic albums" },
  same: { any: "runs of one artist welcome", sometimes: "the same artist now and then", rarely: "rarely the same artist" },
  mood: { morning: "always the morning", room: "always the room", late: "always the small hours" },
  career: { early: "the early years", late: "the late years" },
  live: { none: "no live takes", lots: "lots of live takes" },
  order: { order: "in order", mixed: "mixed" },
  notes: { short: "short notes", long: "the long read" },
  drift: { close: "one family of genres", drift: "genres drifting slowly", anywhere: "any genre" },
  recent: { month: "this month only", season: "the last three months" },
};
export function tuningSummary(env, key, values = null) {
  const t = values ?? tuningOf(env, key);
  return dialsOf(key, env).filter((d) => t[d.id] !== undefined).map((d) => {
    const v = t[d.id];
    if (d.id === "years") return `${v[0]}–${v[1]}`;
    if (d.id === "styles") return stylesShort(v);
    if (d.id === "stay") return v === "only" ? `only ${d.in}` : v === "mostly" ? `mostly ${d.in}` : `wandering from ${d.in}`;
    return SHORT[d.kind]?.[v] ?? v;
  }).join(", ");
}

// THE RULE THE HOUSE COUNTS: a tuned same artist replaces the DJ's own
// artist spacing; its other rules (Deep Dive's albums, Soul's one-artist
// asks) stay.
export function tunedSpacing(env, dj) {
  let base = dj?.spacing ?? null;
  const t = dj?.key ? tuningOf(env, dj.key) : {};
  // How new, tuned: the window the house counts narrows with the dial.
  if (base?.newWithinDays && RECENT_DAYS[t.recent]) {
    base = { ...base, newWithinDays: RECENT_DAYS[t.recent],
      say: String(base.say ?? "").replace("the last twelve months", t.recent === "month" ? "the last month (the listener's tuning)" : "the last three months (the listener's tuning)") };
  }
  const v = t.same;
  if (!v) return base;
  const { artistRun, artistPerHour, artistPerSet, batchActs, say, ...rest } = base ?? {};
  if (v === "any") return Object.keys(rest).length ? rest : null;
  return { ...rest, ...(batchActs ? { batchActs } : {}), artistRun: 1, artistPerHour: v === "rarely" ? 1 : 2,
    say: `never two songs by one act in a row, and no act more than ${v === "rarely" ? "once" : "twice"} an hour (the listener's tuning)` };
}

// The Tune form's fields, as dial values. The panel's sliders send a stop's
// place (0, 1, 2…) and the years as years_from and years_to, with the year
// the form called "now" as years_now (a form drawn in December and sent in
// January means the now it showed); a stop's name, "1966-1970" and
// "2000-now" are read too. Unknown fields are ignored; cleanTuning keeps
// what fits, so a missing field is the DJ's own stop.
export function tuningFromForm(key, form, env = null) {
  const raw = {};
  const get = (n) => String(form?.get?.(n) ?? "").trim();
  for (const d of dialsOf(key, env)) {
    if (d.id === "years") {
      const m = get("years").match(/^(\d{4})\s*[-–]\s*(\d{4}|now)$/);
      const a = m ? m[1] : get("years_from"), b = m ? m[2] : get("years_to");
      const drawn = get("years_now");
      // The top stays text: a number would be read as an older save's.
      if (/^\d{4}$/.test(a) && /^(\d{4}|now)$/.test(b)) raw.years = [Number(a), d.open && b === drawn ? "now" : b];
      continue;
    }
    // The styles as the phone's chips send them (each picked one a "style")
    // and as the TV's field does ("jazz,blues"), with which way they count.
    if (d.id === "styles") {
      const ids = [...(form?.getAll?.("style") ?? []).map(String), ...get("styles").split(",")].map((x) => x.trim()).filter(Boolean);
      if (ids.length) raw.styles = { [get("styles_how") === "out" ? "out" : "only"]: ids };
      continue;
    }
    const v = get(d.id);
    if (!v) continue;
    raw[d.id] = /^\d$/.test(v) ? d.stops[Number(v)] : v;
  }
  return cleanTuning(key, raw, env);
}

// What the Tune form draws for a DJ: each dial with where it stands now.
export function tuneDials(env, key) {
  const t = tuningOf(env, key);
  return dialsOf(key, env).map((d) => d.id === "years"
    ? { ...d, value: t.years ? yearsAt(t.years, d) : d.track, now: thisYear(env) }
    : d.id === "styles" ? { ...d, value: t.styles ?? null }
    : { ...d, value: d.stops.indexOf(t[d.id] ?? d.own), ownAt: d.stops.indexOf(d.own) });
}
