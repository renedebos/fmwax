// A SET'S OWN NAME (the owner, 2026-12-05: "i asked for a surprise me set
// from librarian without saving the longform article on the shelf.... there
// is no way for user to see what the program is about?").
//
// A set that is not kept has no page, and until now nothing but the person's
// own words stood for it: "surprise me: a subject of your own choice" says
// nothing about the subject the DJ chose. fulfill_request now takes a short
// title and a sentence about the set, kept beside those words in
// `ask:<playlistId>` — so they live exactly as long as the set does (every
// write clears `ask:`), and every page that already reads the words reads
// these with them.
//
// No imports: house.js, now.js, routes.js and tools.js all read it.

export const SET_TITLE_MAX = 80;
export const SET_ABOUT_MAX = 160;

// One line of plain text: control characters out, whitespace folded, cut at
// a word with an ellipsis when it runs long. Empty is null.
function line(s, max) {
  const t = String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  if (!t) return null;
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  return `${cut.replace(/\s+\S*$/, "") || cut}…`;
}

// The two fields as the house keeps them: only the ones that have words.
export function setWords({ title, about } = {}) {
  const t = line(title, SET_TITLE_MAX);
  const a = line(about, SET_ABOUT_MAX);
  return { ...(t ? { title: t } : {}), ...(a ? { about: a } : {}) };
}

// What an `ask:` record says about its set, for a page: null when it says
// nothing. Read through setWords again, so a record written before the cap
// (or by hand) still prints as one clean line.
export function askSet(ask) {
  if (!ask || typeof ask !== "object") return null;
  const w = setWords(ask);
  return w.title || w.about ? w : null;
}
