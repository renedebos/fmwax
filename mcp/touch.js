// THE TABLET LOOK: THE TV'S SCREENS, BY TOUCH (the owner, 2026-12-19: "i also
// much prefer the styling of the tv page ... add the phone app functionality
// to the table app looking like the tv app"; tried on the iPad as a prototype
// 2026-12-20, then: "i like the tablet look", "yes build it properly").
//
// A browser that came in by the tablet door (tablet.js) gets every TV screen
// drawn for a finger: each renderer in tv.js and tvpages.js takes `touch`, and
// where a screen speaks of the remote it says the tablet's words instead (a
// box to type an ask where the TV says "Press Guide", "Hold" where it says
// "Hold OK"). What every screen shares is here: a sheet, a few lines for the
// head, and one script. Without `touch` a screen is the TV's, byte for byte
// (test/tablet.test.js holds both sides).
//
// WHAT THE SHEET AND THE SCRIPT ADD, on any screen:
//   - nothing stays amber: the remote's highlight is for a remote;
//   - a press shows as a press, not as "in hand";
//   - Tune's sliders follow a finger (they already took a tap on − , + or
//     the line);
//   - the home's volume, − and +, the phone panel's own step (routes.js
//     "VOLUME, A STEP AT A TIME"): beside the room sideways, on the band
//     upright;
//   - Talk's conversation scrolls under a finger, its voice starts from a
//     touch (an iPad lets a page start sound only from one), and the
//     hands-free switch;
//   - a layout for a tablet held upright.
// Added to a home screen, a tablet opens it without the browser's bars
// (measured on the owner's iPad, 2026-12-20).

export const touchClass = (touch) => (touch ? ' class="touch"' : "");
export const touchHead = (touch) => (touch ? `${HEAD}<style>${CSS}</style>\n` : "");
// The renderers write bare <script> tags; routes.js gives each its nonce.
export const touchJs = (touch) => (touch ? `<script>${JS}</script>\n` : "");

const HEAD = `<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">` +
  `<meta name="apple-mobile-web-app-status-bar-style" content="black"><meta name="apple-mobile-web-app-title" content="fmwax"><meta name="theme-color" content="#131417">\n`;

// THE SHEET. Sideways the TV's own layout stands: it already fills the
// screen. `dvh` because a tablet's browser bars come and go. Upright, one rem
// is a fortieth of the width (the TV's is a sixtieth), and each screen is
// laid out again for forty.
const CSS = `
html.touch{-webkit-text-size-adjust:100%;overscroll-behavior:none}
html.touch body{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
html.touch a,html.touch button{touch-action:manipulation}
html.touch input[type=text]{-webkit-user-select:text;user-select:text}
html.touch main.tv,html.touch main.tvt,html.touch main.tvd.one,html.touch main.tvd.talk,html.touch main.tvd.about{height:100dvh}
html.touch [data-sl]{touch-action:none}
.pill.tabhf[aria-pressed=true]{border-color:var(--q-ink);color:var(--q-ink)}
.tabvoice{margin:.75rem 0 0;font-size:1.0625rem;font-weight:700;color:var(--q-ink)}
/* TALK'S WORDS: a list a finger can move. The TV cuts a long answer's start
   off at the top; a remote has nothing to scroll with. */
html.touch main.talk .thist{justify-content:flex-start;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;touch-action:pan-y;-webkit-mask-image:none;mask-image:none;padding-right:.5rem}
html.touch main.talk .thist>:first-child{margin-top:auto}
/* Pressed, not "in hand". */
html.touch a:active,html.touch button:active{opacity:.72}
html.touch .seg button,html.touch .alt{min-height:44px}
/* THE TYPED ASK. */
.tabask{display:flex;align-items:center;gap:.625rem;margin:0 0 .25rem;flex:0 0 auto}
.tabask input[type=text]{flex:1;min-width:0;box-sizing:border-box;height:3rem;padding:0 1rem;border-radius:.875rem;border:.125rem solid var(--rule);background:var(--raised);color:var(--ink);font:inherit;font-size:1.0625rem;-webkit-appearance:none;appearance:none}
.tabask input[type=text]::placeholder{color:var(--ink-3)}
.tabask input[type=text]:focus{outline:0;border-color:var(--q-ink)}
.tabask .pill{height:3rem;padding:0 1.375rem;font-size:1.0625rem;font-weight:700;background:var(--q-deep);border-color:var(--q-deep);color:var(--q-on-deep)}
/* THE VOLUME. */
.bvol{display:flex;align-items:center;gap:.5rem;flex:0 0 auto}
.bvol .bvl{min-width:4.75rem;text-align:center;font-size:.9375rem;font-weight:600;color:var(--ink-2);white-space:nowrap}
.bvol .iconbtn{font:inherit;font-size:1.625rem;font-weight:600;line-height:1}
.bbreak{display:none}
.tabways{display:flex;flex-wrap:wrap;gap:.625rem;margin:.75rem 0 0}
@media (orientation:portrait){
html.touch{font-size:2.5vw}
html.touch,html.touch body{height:auto;overflow:visible}
html.touch{overflow-y:auto;overflow-x:hidden}
/* HOME: four keys across, the band on two lines. */
html.touch .grid{grid-template-columns:repeat(4,minmax(0,1fr))}
html.touch .band{height:auto;flex-wrap:wrap;row-gap:.875rem;padding:.875rem}
html.touch .bbreak{display:block;flex:0 0 100%;height:0;margin:0}
html.touch .band .btext{flex:1 1 10rem;width:0}
html.touch .band .bvol{order:1}
html.touch .band .bctl{order:2;flex:1 1 auto;justify-content:center}
html.touch .band .bicons{order:3}
html.touch .rooms .room{padding:0 .875rem}
/* THE SONG, LARGE: the sleeve over its words. */
html.touch .dwrap{padding:1.5rem 2rem 1.375rem}
html.touch .dmid{flex-direction:column;align-items:stretch;justify-content:center;gap:1.5rem}
/* The words keep their height; the cover takes what they leave (--dc, the
   script: TOUCH_COVER_JS). A short screen shows one song of Up next. */
html.touch .dcover{width:var(--dc,22rem);height:var(--dc,22rem);align-self:center}
html.touch .dtext{height:auto;flex:0 0 auto}
html.touch .dbot{grid-template-columns:minmax(0,1fr);height:auto;row-gap:.75rem;justify-items:center}
html.touch .dright{justify-content:center;flex-wrap:wrap}
html.touch .vcard{width:auto;max-width:calc(100% - 2rem)}
/* ABOUT THIS SONG: the bar takes the height its buttons need, over the words
   and never on them; a finger turns the page. */
html.touch .vabout{padding-top:0}
html.touch .vabout .vhead{position:sticky;margin:0 -2.5rem;flex-wrap:wrap}
html.touch .vabout .vhead h1{white-space:nowrap}
html.touch .apage{display:none}
html.touch .aside{position:static}
/* A DJ: one column, the options under the ideas. */
html.touch main.tvd.one{height:auto;min-height:100dvh;overflow:visible}
html.touch .body,html.touch .body.two{grid-template-columns:minmax(0,1fr);overflow:visible}
html.touch .col{overflow:visible}
html.touch .ideas3{grid-template-columns:minmax(0,1fr)}
html.touch .body{align-content:start}
html.touch .steer{height:auto;flex-wrap:wrap;row-gap:.5rem;padding:.75rem 1rem}
html.touch .steer p{flex:1 1 100%}
/* TUNE: the name and what it says over the slider. */
html.touch main.tvt{height:auto;min-height:100dvh;padding:1.125rem 1.5rem 1.25rem}
html.touch main.tvt form{min-height:calc(100dvh - 2.375rem)}
html.touch .tsubl{flex-wrap:wrap}
html.touch .tlist{gap:1rem}
html.touch .trow{grid-template-columns:3rem minmax(0,1fr) 3rem;grid-template-areas:"k k k" "m s p";height:auto;row-gap:.125rem}
html.touch .trow .tk{grid-area:k}html.touch .trow .tval{grid-area:k;justify-self:end;white-space:nowrap}
html.touch .trow .step[data-step="-1"]{grid-area:m}html.touch .trow .sl{grid-area:s}html.touch .trow .step[data-step="1"]{grid-area:p}
html.touch .stgrid{grid-template-columns:repeat(3,minmax(0,1fr))}html.touch .stbar{flex-wrap:wrap;row-gap:.5rem}
html.touch .tfoot{flex-wrap:wrap}
/* THE SHELF, FAVORITES, THE DJs: four across. */
html.touch .sgrid,html.touch .dgrid{grid-template-columns:repeat(4,minmax(0,1fr))}
html.touch main.tvs{padding:0 1.25rem 1.5rem}
html.touch .tvd.list{--tw:calc((100vw - 3.5rem - 1.25rem - 1.875rem) / 4)}
html.touch .dband .dgrid{grid-template-columns:repeat(4,var(--tw))}
html.touch .dpair{flex-direction:column}
html.touch .shead{flex-wrap:wrap}
/* TALK: what plays is a line over the conversation. */
html.touch .tbody{flex-direction:column;gap:1rem}
html.touch .tnow{width:auto}
html.touch .tnc{display:grid;grid-template-columns:6rem minmax(0,1fr);column-gap:1rem;align-items:center}
html.touch .tnart{width:6rem;height:6rem;grid-row:1 / span 2}
html.touch .tnc .tk{margin:0;align-self:end}html.touch .tnw{margin:0;align-self:start}
html.touch .tfoot{white-space:normal}
/* ABOUT: one column. */
html.touch main.tvd.about{height:auto;min-height:100dvh}
html.touch .acols{grid-template-columns:minmax(0,1fr)}
}
@media (orientation:portrait) and (min-aspect-ratio:5/7){html.touch .dn~.dn{display:none}}
/* THE SONG, LARGE, HELD WIDE: the cover as tall as the middle of the screen
   (--dc, the script), its words as tall beside it; the TV's 21rem until the
   script has measured (the owner, 2026-12-28: "can the cover art be a bit
   larger? we seem to have enough space for that?"). */
@media (orientation:landscape){html.touch .dcover{width:var(--dc,21rem);height:var(--dc,21rem)}html.touch .dtext{height:var(--dc,21rem)}}`;

// HOW BIG THE SONG'S COVER IS, in px (the owner, 2026-12-28: "build the larger
// cover on the song screen"). Held wide it is as tall as the middle of the
// screen, never more than 28rem and never less than the TV's 21rem (on the
// iPad, 413 became 550). Upright it is what the song's words leave of the
// height, never more than 30rem or the screen's width, never less than 8rem
// (451 became 492; 22rem was the cap). Measured in a browser at 1180 by 820,
// 820 by 1180, 1024 by 768, 768 by 1024, 1366 by 1024 and 1024 by 1366.
export const TOUCH_COVER_JS = `function coverSide(tall, rem, midW, midH, wordsH) {
    return Math.floor(tall ? Math.max(8 * rem, Math.min(30 * rem, midW, midH - wordsH - 1.5 * rem)) : Math.max(21 * rem, Math.min(28 * rem, midH)));
  }`;

// THE SCRIPT. What a screen does by touch; what it says is drawn by its
// renderer. No backticks in here: it lives inside a template literal.
const JS = `
(function () {
  var D = document, FIELD = /^(INPUT|TEXTAREA|SELECT)$/;
  function all(sel, root) { return Array.prototype.slice.call((root || D).querySelectorAll(sel)); }

  /* NOTHING STAYS AMBER. The TV's screens put the remote on a button as they
     open and after every change; here only a text box takes the focus, and
     a button a finger pressed lets go of it. */
  var nativeFocus = HTMLElement.prototype.focus;
  HTMLElement.prototype.focus = function () { if (FIELD.test(this.tagName)) return nativeFocus.apply(this, arguments); };
  function calm() { var a = D.activeElement; if (a && a !== D.body && !FIELD.test(a.tagName)) a.blur(); }
  calm();
  D.addEventListener("click", function (e) { if (e.isTrusted) setTimeout(calm, 160); }, true);
  window.addEventListener("pageshow", calm);

  /* TUNE: a slider follows the finger. The screen's own script already takes
     a press anywhere on the line; this hands it one for every move. */
  all("[data-sl]").forEach(function (sl) {
    var down = false, raf = 0, x = 0;
    function go() { raf = 0; sl.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, clientX: x, clientY: 0 })); }
    function ask() { if (!raf) raf = requestAnimationFrame(go); }
    sl.addEventListener("pointerdown", function (e) { down = true; x = e.clientX; try { sl.setPointerCapture(e.pointerId); } catch (err) {} ask(); });
    sl.addEventListener("pointermove", function (e) { if (down) { x = e.clientX; ask(); } });
    ["pointerup", "pointercancel"].forEach(function (t) { sl.addEventListener(t, function () { down = false; }); });
  });

  /* A DJ'S TYPED ASK: the screen's own script marks a form as sent and says
     so; this only keeps an empty box from going. */
  all("form.tabask").forEach(function (f) {
    var box = f.querySelector('input[name="words"]');
    f.addEventListener("submit", function (e) { if (box && !box.value.trim()) { e.preventDefault(); e.stopPropagation(); } });
  });

  var talk = D.querySelector("main.talk");
  if (talk) {
    /* HANDS-FREE, THE SWITCH (the owner, 2026-12-20: "lets keep the option"):
       a tap leaves or takes away this tablet's cookie and loads the screen
       again, which closes the line that was open. */
    all("[data-tabhf]", talk).forEach(function (sw) {
      sw.addEventListener("click", function () {
        var on = sw.getAttribute("data-tabhf") === "1";
        D.cookie = "fmtabhf=" + (on ? "" : "1") + "; Path=/; Max-Age=" + (on ? 0 : 31536000) + "; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : "");
        sw.disabled = true; location.reload();
      });
    });

    /* HANDS-FREE WAITS FOR ONE TAP (its renderer leaves out data-preopen):
       the line opens from the button, and while it is not open the line
       under the button says so. */
    var ts = D.getElementById("tstate");
    if (ts && talk.getAttribute("data-handsfree") === "1" && talk.getAttribute("data-preopen") !== "1") {
      var first = function () {
        if (talk.getAttribute("data-hf") !== "1" && ts.textContent === "Hold the button and speak.") ts.textContent = "Tap the button once, then just speak.";
      };
      first();
      new MutationObserver(first).observe(ts, { childList: true, characterData: true, subtree: true });
    }

    /* TALK'S VOICE (the owner on the iPad, 2026-12-20: "i dont hear any audio
       answer back, just the text"; after this: "i hear the answer now"). An
       iPad lets a page start sound only from a touch, and the line may open
       before one: every touch starts the voice if it is not running, and a
       line says so while a voice is there and silent. */
    var voice = D.getElementById("voice"), vnote = D.getElementById("tabvoice");
    if (voice) {
      var wake = function () { if (voice.paused) { try { var pl = voice.play(); if (pl && pl.catch) pl.catch(function () {}); } catch (err) {} } };
      ["pointerup", "touchend", "click"].forEach(function (ev) { D.addEventListener(ev, wake, true); });
      if (vnote) setInterval(function () { vnote.hidden = !(voice.srcObject && voice.paused); }, 500);
    }

    /* TALK'S WORDS (the owner on the iPad, 2026-12-20: "i dont see the the
       text scrolling down"; after this: "the scrolling works now"). The list
       scrolls under a finger. A new turn is shown from its first line: at
       the foot when it fits, from its top when it is taller than the list,
       since the words arrive ahead of the voice. A touch on the list leaves
       it where the finger put it until the next turn begins. */
    var hist = D.getElementById("thistory");
    if (hist) {
      var lastTurn = null, byHand = false;
      var keep = function () {
        var last = hist.lastElementChild;
        if (!last) return;
        if (last !== lastTurn) { lastTurn = last; byHand = false; }
        if (byHand) return;
        var end = hist.scrollHeight - hist.clientHeight;
        var top = last.getBoundingClientRect().top - hist.getBoundingClientRect().top + hist.scrollTop;
        hist.scrollTop = Math.max(0, Math.min(end, top));
      };
      new MutationObserver(keep).observe(hist, { childList: true, characterData: true, subtree: true });
      ["touchstart", "wheel"].forEach(function (ev) { hist.addEventListener(ev, function () { byHand = true; }, { passive: true }); });
      window.addEventListener("resize", keep);
      keep();
    }
  }

  /* THE SONG, LARGE: the cover takes the room there is. Upright that is what
     the song's words leave of the height (the review, 2026-12-24: at 768 by
     1024 the title was sliced); held wide, the height of the middle. */
  ${TOUCH_COVER_JS}
  var mid = D.querySelector(".dmid"), words = mid ? mid.querySelector(".dtext") : null;
  if (words && window.ResizeObserver) {
    var fit = new ResizeObserver(function () {
      if (!words.offsetHeight) return;
      var rem = parseFloat(getComputedStyle(D.documentElement).fontSize);
      mid.style.setProperty("--dc", coverSide(window.matchMedia("(orientation:portrait)").matches, rem, mid.clientWidth, mid.clientHeight, words.offsetHeight) + "px");
    });
    fit.observe(mid); fit.observe(words);
  }

  /* HOME: THE VOLUME, the phone panel's own step and its own words. Shown
     only where the phone shows it: a WiiM the helper can step (or the
     receiver behind it), or another speaker while Spotify plays there. */
  var tv = D.querySelector("main.tv"), vol = tv ? tv.querySelector(".bvol") : null;
  if (vol) {
    var base = tv.getAttribute("data-base"), name = vol.getAttribute("data-name") || "", last = null, busy = false;
    var band = tv.querySelector(".band"), bctl = band ? band.querySelector(".bctl") : null;
    /* WHERE IT SITS: sideways beside the room it belongs to, where the top
       row has the width; upright on the band's second line. */
    var nav = tv.querySelector(".rooms"), gap = nav ? nav.querySelector(".gap") : null, tall = window.matchMedia("(orientation:portrait)");
    var place = function () {
      if ((tall.matches || !gap) && band) { if (bctl) band.insertBefore(vol, bctl); else band.appendChild(vol); }
      else if (gap) nav.insertBefore(vol, gap);
    };
    place();
    if (tall.addEventListener) tall.addEventListener("change", place); else if (tall.addListener) tall.addListener(place);
    var label = vol.querySelector(".bvl"), both = all("[data-vol]", vol);
    var SAY = { fixed: "On your amplifier", off: "Receiver is off", "helper-off": "Helper is off", timeout: "No answer", unreachable: "No answer",
      gone: "Not playing there", throttled: "Spotify's quota", failed: "Try again" };
    var volOf = function () {
      var o = last; if (!o || !name) return null;
      var sp = o.lan && o.lan.speakers ? o.lan.speakers[name] : null, v = sp && sp.vol ? sp.vol : null, hands = !!(o.lan && o.lan.hands);
      if (v && v.by === "wiim" && hands) return { words: "Volume " + v.level, can: true, low: v.level <= 0, high: v.level >= (v.max || 100) };
      if (v && v.by === "denon" && hands) return v.on && typeof v.db === "number" ? { words: "Denon " + (v.db + 80).toFixed(v.db % 1 ? 1 : 0), can: true, low: v.db <= -80 } : { words: "Denon is off", can: false };
      if (v && v.by === "fixed") return { words: "On your amplifier", can: false };
      if ((o.speakers || []).some(function (s) { return s && s.name === name; })) return null;
      if (o.state === "playing" && o.device === name && typeof o.devVol === "number") return { words: "Volume " + o.devVol, can: true, low: o.devVol <= 0, high: o.devVol >= 100 };
      return null;
    };
    var fill = function (words) {
      var v = volOf();
      vol.hidden = !v;
      if (!v) return;
      label.textContent = words || v.words;
      both.forEach(function (b) { b.hidden = !v.can; b.disabled = busy || !v.can || (b.getAttribute("data-vol") === "down" ? !!v.low : !!v.high); });
    };
    var look = function () {
      fetch(base + "/playing", { cache: "no-store", headers: { accept: "application/json" } })
        .then(function (r) { return r.json(); }).then(function (o) { last = o; if (!busy) fill(); }).catch(function () {});
    };
    both.forEach(function (b) {
      b.addEventListener("click", function () {
        if (busy || b.disabled || !name) return;
        busy = true; fill();
        var body = new URLSearchParams(); body.set("do", "vol"); body.set("dir", b.getAttribute("data-vol")); body.set("device", name);
        fetch(base + "/wiim/transport", { method: "POST", body: body, cache: "no-store", headers: { accept: "application/json" } })
          .then(function (r) { return r.json().catch(function () { return { code: "failed" }; }); })
          .then(function (a) {
            var said = "";
            if (a && a.ok && a.vol && last) {
              var sp = last.lan && last.lan.speakers ? last.lan.speakers[name] : null;
              if (sp && a.vol.by !== "spotify") sp.vol = a.vol; else if (a.vol.by === "spotify") last.devVol = a.vol.level;
            } else if (!(a && a.ok)) {
              if (a && a.code === "helper-off" && last && last.lan) last.lan.hands = false;
              said = SAY[a && a.code] || SAY.failed;
            }
            busy = false; fill(said);
            if (said) setTimeout(function () { if (!busy) fill(); }, 4000);
          })
          .catch(function () { busy = false; fill(SAY.failed); });
      });
    });
    look();
    D.addEventListener("visibilitychange", function () { if (D.visibilityState === "visible") look(); });
  }
})();
`;
