// THE TV's AND THE TABLET's SCREENS, the review of 2026-12-24 (finding 42):
// what each screen must keep, as far as the page's own text and scripts can
// say it. The sizes and colours were measured in a browser.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

import { TV_ARROWS_JS, TV_BASE_CSS, renderTv } from "../tv.js";
import { TOUCH_COVER_JS } from "../touch.js";
import { renderTvShelf, renderTvDjs, renderTvDj, renderTvRead, renderTvReading, renderTvReadingArtist } from "../tvpages.js";

const home = (touch = false) => renderTv({ base: "/b", rooms: [{ name: "Pro Plus", slug: "pro-plus", wiim: true }], room: { name: "Pro Plus", slug: "pro-plus", wiim: true }, touch });
const upright = (html) => html.slice(html.indexOf("@media (orientation:portrait){"));

test("1: the song page upright: the words keep their height, the cover gives way", () => {
  const css = upright(home(true));
  assert.match(css, /html\.touch \.dtext\{height:auto;flex:0 0 auto\}/);
  assert.match(css, /html\.touch \.dcover\{width:var\(--dc,22rem\);height:var\(--dc,22rem\)/);
  assert.match(css, /min-aspect-ratio:5\/7\)\{html\.touch \.dn~\.dn\{display:none\}\}/, "one line of Up next where the screen is short");
  assert.ok(home(true).includes('setProperty("--dc"') && !home().includes("--dc"));
});

// The larger cover (the owner, 2026-12-28: "the tablet song page can the cover
// art be a bit larger? we seem to have enough space for that?"). Sizes in px,
// the iPad's own: 1rem is 19.667 held wide (1180 by 820), 20.5 upright.
test("1b: the song page's cover takes the room there is: as tall as the middle held wide, what the words leave upright", () => {
  const side = vm.runInNewContext(`(function(){${TOUCH_COVER_JS} return coverSide; })()`);
  const W = 19.667, U = 20.5;
  // Held wide: the middle's height, never more than 28rem, never less than the TV's 21rem.
  assert.equal(side(false, W, 1101, 576, 550), 550, "the iPad held wide: 413 before");
  assert.equal(side(false, W, 1116, 500, 500), 500, "a lower screen: all of the middle");
  assert.equal(side(false, W, 900, 380, 413), 413, "never smaller than it was");
  // Upright: what the words leave, never more than 30rem or the screen's width, never less than 8rem.
  assert.equal(side(true, U, 738, 809, 286), 492, "the iPad upright: 451 before");
  assert.equal(side(true, U, 738, 1300, 300), 615, "a very tall screen: 30rem");
  assert.equal(side(true, U, 500, 1300, 300), 500, "a narrow one: its width");
  assert.equal(side(true, U, 738, 500, 420), 164, "a short one: the words first, the cover 8rem");
  // The sheet: the cover and its words follow --dc held wide too; the TV's own sheet knows none of it.
  const css = home(true);
  assert.match(css, /@media \(orientation:landscape\)\{html\.touch \.dcover\{width:var\(--dc,21rem\);height:var\(--dc,21rem\)\}html\.touch \.dtext\{height:var\(--dc,21rem\)\}\}/);
  assert.match(upright(css), /html\.touch \.dcover\{width:var\(--dc,22rem\);height:var\(--dc,22rem\)/, "upright, as it was until the script has measured");
  assert.ok(css.includes(TOUCH_COVER_JS) && css.includes('coverSide(window.matchMedia("(orientation:portrait)").matches'), "the page's script sizes it");
  assert.ok(!home().includes("coverSide") && !home().includes("orientation:landscape"), "the TV's page is the TV's");
});

// The page's own function, over a page of three tiles.
function placePage(js, store) {
  const el = (f) => ({ f, getAttribute: () => f, closest() { return this; } });
  const tiles = ["p:a", "p:b", "p:c"].map(el);
  let click = null;
  const main = { querySelector: (s) => tiles.find((t) => s === "a.prog" || s === `a.prog[data-f="${t.f}"]`) ?? null, addEventListener: (_, fn) => { click = fn; } };
  const got = vm.runInNewContext(`(function(){${js} return tvPlace(main, "tv:shelf", "a.prog"); })()`,
    { main, window: { addEventListener() {} }, document: { addEventListener() {} }, sessionStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } } });
  return { got, press: (i) => click({ target: tiles[i] }) };
}
test("2: Back from what a tile opened lands on that tile, once; a list opened afresh starts at its first", () => {
  const store = {};
  const one = placePage(TV_ARROWS_JS, store);
  assert.equal(one.got, null);
  one.press(2);
  assert.equal(placePage(TV_ARROWS_JS, store).got.f, "p:c");
  assert.equal(placePage(TV_ARROWS_JS, store).got, null);
  assert.ok(renderTvShelf({ base: "/b", rows: [] }).includes('tvPlace(main, "tv:shelf", "a.prog") || home()'));
  assert.ok(renderTvDjs({ base: "/b", groups: { house: [], guests: [], writers: [] } }).includes('tvPlace(main, "tv:djs", "a.dtile") || home()'));
});

test("3: the small grey words keep 4.5 to 1 over the backdrop, whatever the cover", () => {
  const css = home();
  const lum = (c) => c.map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((a, v, i) => a + v * [.2126, .7152, .0722][i], 0);
  const hex = (h) => h.match(/\w\w/g).map((x) => parseInt(x, 16));
  const ink = hex(/--ink-3:#(\w{6})/.exec(TV_BASE_CSS)[1]), ground = hex(/\.vdis\{[^}]*background:#(\w{6})/.exec(css)[1]);
  const o = Number(/\.dbg\{[^}]*opacity:([.\d]+)/.exec(css)[1]);
  // The lightest a cover can make it: white, at that opacity over the ground.
  const back = ground.map((g) => o * 255 + (1 - o) * g);
  assert.ok((lum(ink) + .05) / (lum(back) + .05) >= 4.5);
});

test("4: About this song upright: the bar takes its own height, and no Page up or down", () => {
  const css = upright(home(true));
  assert.match(css, /html\.touch \.vabout \.vhead\{position:sticky;[^}]*flex-wrap:wrap/);
  assert.match(css, /html\.touch \.apage\{display:none\}/);
  assert.match(css, /html\.touch \.aside\{position:static\}/, "the cover scrolls with the words, not half under the bar");
  assert.match(css, /html\.touch \.vabout \.vhead h1\{white-space:nowrap\}/);
});

test("5: the Reading pages by touch say nothing of the arrows or OK; the TV's still do", () => {
  const view = { artists: [], chips: [], all: 1, none: 0 }, artist = { key: "a", name: "A", djs: [], blocks: [] };
  for (const [name, draw] of [["read", (touch) => renderTvRead({ base: "/b", name: "A", touch })],
    ["reading", (touch) => renderTvReading({ base: "/b", view, n: 1, touch })], ["artist", (touch) => renderTvReadingArtist({ base: "/b", artist, touch })]]) {
    assert.ok(draw(false).includes("OK to open"), name);
    assert.ok(!draw(true).includes("OK to open"), name);
  }
});

test("6: the song's menu: four lines of title, three of artist and album", () => {
  const css = home();
  assert.match(css, /\.o1,\.o2\{overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:4\}\.o2\{-webkit-line-clamp:3\}/);
});

test("7: a finger's 44 px on a DJ's settings and Surprise me", () => {
  assert.match(home(true), /html\.touch \.seg button,html\.touch \.alt\{min-height:44px\}/);
});

test("8: down from Surprise me is the idea under it, not the settings beside it; with no idea, the settings", () => {
  const move = (withIdea) => {
    let at = null;
    const ctl = (name, l, t, w, h, alt) => ({ name, offsetParent: {}, classList: { contains: () => !!alt }, closest: () => null, focus() { at = name; }, getBoundingClientRect: () => ({ left: l, top: t, width: w, height: h, right: l + w, bottom: t + h }) });
    const alt = ctl("surprise", 1000, 200, 200, 64, true);
    const all = [alt, ctl("short", 1260, 300, 200, 72), ...(withIdea ? [ctl("idea", 80, 280, 1120, 144)] : [])];
    vm.runInNewContext(`(function(){${TV_ARROWS_JS} tvMove(root, "down", function(){}); })()`, { root: { querySelectorAll: () => all }, window: { addEventListener() {} }, document: { activeElement: alt, addEventListener() {} } });
    return at;
  };
  assert.equal(move(true), "idea");
  assert.equal(move(false), "short");
});

test("9: a house DJ's three-line idea has its card's room; the bar's third line steps out for a message", () => {
  const css = renderTvDj({ base: "/b", action: "/b/dj", set: {}, d: { key: "hank", name: "Hank", kind: "house", btn: 5, ideas: ["one"], runsLeft: 1 } });
  assert.match(css, /\.ideas3 \.idea\{min-height:6rem;max-height:6rem;/);
  assert.ok(home().includes('function third() { show(q(".b3"), sayEl.hidden && !!(band && band.line3)); }'));
});

test("10: a page with the two bars stops a tabbed-to control above them", () => {
  assert.match(readFileSync(new URL("../programs.js", import.meta.url), "utf8"),
    /html:has\(\.page\.tabbed\)\{scroll-padding-bottom:calc\(64px \+ 56px \+ env\(safe-area-inset-bottom\) \+ \.5rem\)\}/);
});
