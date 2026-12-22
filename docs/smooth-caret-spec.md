# Smooth text cursor (portable)

The text cursor (caret) in every text box glides to its next place as somebody
types, instead of snapping from letter to letter. One small JavaScript file, no
extra markup, no CSS file and no library. It works on boxes that already exist
and on ones added to the page later.

It fits any site or web app whose `<input>` and `<textarea>` boxes have a border
or a background colour of their own in the CSS. Nothing here depends on a
framework or a bundler.

## The short version

1. Browsers can't animate their own cursor, so hide it on the focused box with
   `caret-color: transparent`.
2. Lay the same text out in a hidden copy (a "mirror") with the same font,
   padding and alignment, and read where the letter at `selectionStart` sits.
   Take off `scrollLeft` and `scrollTop`.
3. Draw a thin line there, and close the distance to each new place over about
   120 ms.
4. Blink it when nothing is happening, and give the browser's own cursor back
   whenever the drawn one can't be trusted.

## Decisions this spec is built on

| Question | Decision |
| --- | --- |
| What draws the line? | **The box's own background picture**: a one-colour gradient, sized to 2 px by the height of the letters (not the `line-height`) and moved with `background-position`. No element stays in the page. See *Why a background and not a `div`*. |
| What moves it? | **`requestAnimationFrame`**, covering the same share of what is left for every millisecond. A CSS transition starts its curve again at each key, which looks jerky in quick typing. |
| How fast? | A time constant of **40 ms**: two thirds of the way after 40 ms, as good as there after 120 ms. |
| Which boxes? | `<textarea>` and `<input>` of type `text`, `search`, `password`, `tel` and `url`. |
| Email and number boxes? | **Change them to `type="text"`** with an `inputmode`. See *Email and number boxes*. |
| Reduced motion? | **The browser's own cursor**, untouched. |

## Why a background and not a `div`

The usual recipe puts an absolutely positioned `div` over the box and moves it
with a CSS transform. That works in a demo, but on a real page the `div` has to
be kept in step with everything around the box:

| With a `div` on top | With a background |
| --- | --- |
| Needs a wrapper or a place in `<body>`, which can upset flex gaps, `:last-child` rules and scripts that redraw the form | Leaves nothing in the page (the hidden mirror is there only while it is measured) |
| Floats over sticky headers and menus unless it is clipped by hand | Is inside the box, so it is covered when the box is |
| Has to follow every scrolling parent, resize and layout shift | Moves with the box by itself |
| Needs a `z-index` that beats dialogs | Has none |

What a background can't do is show on a box that has a background picture
already, or on one the browser has just filled in, because browsers paint over
the background there. Both keep the browser's own cursor.

## Working out where the line goes

The mirror is a `div` with `visibility: hidden`, put in `<body>` to be measured
and taken out again straight away. These are the parts that are easy to get
wrong:

- **Copy every style that moves a letter**: the font (family, size, weight,
  style, stretch, variant, kerning, features), `letter-spacing`, `word-spacing`,
  `line-height`, `text-align`, `text-indent`, `text-transform`, `tab-size`,
  `direction` and all four paddings.
- **Measure letters in place, not the width of the text so far.** Put the whole
  text in the mirror and use a `Range` around the letter next to the cursor. The
  text on its own is the wrong width when letters are kerned, and in a textarea
  it wraps in different places.
- **Use the left edge of the letter after the cursor.** At the end of a line,
  where there is none, use the right edge of the letter before.
- **An empty line has no letters**, so put a stand-in there and measure that.
- **Don't trust `clientWidth` on an `<input>`.** Browsers disagree about whether
  it includes the padding. Take the borders off `offsetWidth`. A textarea's
  `clientWidth` is right, and leaves out its scroll bar.
- **Never copy a password.** Fill the mirror with as many dots as the password has
  characters. Which dot depends on the browser: some draw `•` (U+2022), others
  the much wider `●` (U+25CF), and with the wrong one the line drifts further off
  with every character. The module finds out by measuring a hidden password box
  full of made-up letters, once. Headless Firefox draws the small dot and a
  Firefox window can draw the wide one, so check this in a real window.
- **Leave out letter boxes with no width.** For the first letter after a line
  break, Safari's engine also gives an empty box at the end of the row above.
- **Where a long line wraps, one position means two places**: the end of a row and
  the start of the next. Browsers don't say which one they show, so the browser's
  own cursor is used just there. Typing at the end of the text never gets there.
- **Scrolled text takes the line along.** When somebody scrolls, move the line by
  the same amount at once. When it is typing that scrolls a full box, don't: the
  line would hop back with every letter instead of staying at the edge.
- **A long text can scroll the cursor out of sight.** Hide the line then.

## When to look again

Listen on the document, in the capture phase, for `input`, `selectionchange`,
`keydown`, `keyup`, `pointerdown`, `pointerup`, `change` and `scroll`. None of
them measures anything itself: each asks for one update on the next frame, and
the update measures only if the text, the selection, the scroll position, the
size, the type or a style that moves letters is different from last time.

Three things come without any of those events:

- **A script changes the text** (a form that empties itself after sending). The
  blink timer asks for an update too, so that is caught within about half a
  second.
- **The box changes size.** A `ResizeObserver` on the focused box.
- **A web font arrives late.** The `loadingdone` event of `document.fonts`.

## Blinking

On for 530 ms, then off for 530 ms, which is close to what most systems do. Each
move starts it again from "on", so the line never disappears while somebody
types. Hide it by setting `background-size` to `0 0`.

## When to leave the browser's cursor alone

| When | Why |
| --- | --- |
| `prefers-reduced-motion: reduce` | The person asked for less movement |
| `forced-colors: active` | High contrast modes take gradients away, so there would be no cursor at all |
| `:autofill` matches | The browser forces its own background on the box |
| The box has a background picture | It would be lost |
| `selectionStart` is `null` | The browser won't say where its cursor is |
| Text is selected | No cursor shows then. Phones can also colour the selection handles with `caret-color`, so it must not be transparent |
| The box is read-only | It has no cursor |
| The cursor is where a long line wraps in a textarea | It could be on either row |
| A textarea doesn't wrap (`wrap="off"`, or `white-space: pre` or `nowrap`) | The mirror wraps its text, so the line would land on the wrong row |
| Something else gives the box a background while it is being typed in | The line would be gone, and the browser's cursor with it |

Put back exactly the inline styles that were there before, every time, except any
that something else has changed since.

## Email and number boxes

`selectionStart` is always `null` on `type="email"` and `type="number"`, so
nothing can be drawn in them. Use a text box set up to do
the same job:

```html
<!-- before -->
<input type="email" name="email" required>
<input type="number" name="year" min="2000" max="2030">

<!-- after -->
<input type="text" inputmode="email" autocapitalize="none" autocorrect="off" spellcheck="false"
  autocomplete="email" name="email" required
  pattern="\s*[^\s@]+@[^\s@.]+(\.[^\s@.]+)+\s*" title="An email address, like name@example.com">
<input type="text" inputmode="numeric" maxlength="8" name="year">
```

Phones still show the right keyboard. What is lost has to be made up for:

- An email box trims spaces from its value. A text box doesn't, so trim it before
  it is used, and check it on the server as always.
- A number box has `min`, `max`, `valueAsNumber` and arrow-key steps. Check the
  range in the script, and look for code that reads `valueAsNumber` or
  `validity.badInput`.
- `inputmode` only picks the keyboard. Letters can still be typed or pasted into
  the number box, so check for them too.
- CSS and scripts that look for `[type="email"]` or `[type="number"]` no longer
  find the box. Point them at its `name` or a class.
- Inside a JavaScript template string, write each `\` in the pattern as `\\`.
  Otherwise `\s` turns into a plain `s` with no error, and addresses with an "s"
  in the wrong place, such as `chris@example.com`, are refused.

A box that can't be changed simply keeps the browser's own cursor. So do
`contenteditable` areas, and boxes inside a shadow root (web components) or an
`<iframe>`, which listeners on the page's document can't see into.

## Putting it in

1. Save the module below as `smooth-caret.js`.
2. Call it once when the page starts, from a script loaded with
   `<script type="module">`:

   ```js
   import { startSmoothCaret } from "./smooth-caret.js";

   startSmoothCaret();
   ```

   On a site with no modules, delete the word `export` from the file, load it with
   an ordinary `<script>` tag at the end of `<body>`, and call
   `startSmoothCaret()` in a script after it.

3. Give every text box a `border` or a `background-color` in the CSS if it has
   neither. A box still drawn in the browser's own style loses that style as soon
   as it gets a background picture, so its border would change on every focus.
4. Look for CSS transitions on text boxes. `transition: background` or
   `transition: all` also slides the line, on top of the script. Name
   `background-color` instead.
5. Look for `!important` on a text box's `background` or `caret-color`, and take
   it off. It beats the inline styles the line needs: on `background` the box
   shows no cursor at all, and on `caret-color` it shows two.
6. Change the email and number boxes.
7. If the site has a service worker with a list of files, add the new one.

To change the feel, change `GLIDE_MILLISECONDS`: 25 is brisk, 40 is smooth and 70
is dreamy. Past about 80 the line falls visibly behind quick typing. The line's
colour is the box's text colour. Put another colour in the gradient to change it.

## The module

```js
// Makes the text cursor slide to its new place as somebody types, in every
// text box on the site, instead of jumping from letter to letter.
//
// Browsers can't animate their own cursor, so while a text box has the focus
// its own cursor is made see-through and one is drawn in its place: a thin
// line that is the box's background picture. A background sits inside the
// box, so it scrolls, clips and stacks with it, and nothing is added to the
// page around the box. Where the line goes is worked out from a hidden copy of
// the text, laid out the same way.
//
// The browser's own cursor is left alone when:
// - the device asks for reduced motion, or uses forced colours
// - the box doesn't say where its cursor is (type="email" and type="number"
//   never do; type="text" with an inputmode does the same job and tells)
// - the browser has just filled the box in by itself (it paints over any
//   background), or the box already has a background picture
// - text is selected, when no cursor shows at all (iPhones also colour the
//   selection handles like the cursor, so it must not be see-through then)
// - it is where a long line wraps in a textarea, which can mean the end of one
//   row or the start of the next (browsers don't say which), or the textarea
//   doesn't wrap at all
//
// Call startSmoothCaret() once, when the page starts. It listens on the
// document, so boxes that are drawn later work too.

// How quickly the line closes in on its new place. After this many
// milliseconds about two thirds of the way is done, and after three times as
// many it is as good as there. Quick typing never leaves it far behind.
const GLIDE_MILLISECONDS = 40;
// The line is this wide.
const CARET_WIDTH = 2;
// The line shows for this long, then hides for this long. It stays on while
// it is being moved.
const BLINK_MILLISECONDS = 530;
// Nearer than this (in pixels) counts as there.
const CLOSE_ENOUGH = 0.2;

// The kinds of <input> that hold text and say where their cursor is.
const TEXT_INPUT_TYPES = ["text", "search", "password", "tel", "url"];

// The styles that decide where each letter goes, copied to the hidden copy.
const COPIED_STYLES = [
  "direction", "fontFamily", "fontFeatureSettings", "fontKerning", "fontSize", "fontStretch", "fontStyle",
  "fontVariant", "fontVariationSettings", "fontWeight", "letterSpacing", "lineHeight", "paddingBottom",
  "paddingLeft", "paddingRight", "paddingTop", "tabSize", "textAlign", "textIndent", "textRendering",
  "textTransform", "wordSpacing",
];

// The inline styles the line needs on the box. What was there before is put
// back when the box loses the focus.
const BORROWED_STYLES = ["backgroundImage", "backgroundPosition", "backgroundRepeat", "backgroundSize", "caretColor"];

// The hidden copy of the text, made the first time it is needed.
let mirror = null;
// The dot this browser shows for each letter of a password, once it is known.
let passwordDot = null;
// The box being typed in and everything about its line, or null.
let active = null;

// Whether an element is a box this can draw a cursor in.
function isTextBox(element) {
  if (element instanceof HTMLTextAreaElement) {
    return true;
  }
  return element instanceof HTMLInputElement && TEXT_INPUT_TYPES.includes(element.type);
}

// Whether the device wants no movement, or picks the colours itself (which
// takes drawn backgrounds away).
function shouldStayStill() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches || window.matchMedia("(forced-colors: active)").matches;
}

// Whether the browser filled the box in by itself.
function isFilledIn(field) {
  for (const selector of [":autofill", ":-webkit-autofill"]) {
    try {
      if (field.matches(selector)) {
        return true;
      }
    } catch {
      // This browser doesn't know that name for it.
    }
  }
  return false;
}

// Makes the hidden copy.
function makeMirror() {
  mirror = document.createElement("div");
  mirror.setAttribute("aria-hidden", "true");
  Object.assign(mirror.style, {
    position: "fixed",
    top: "0",
    left: "0",
    margin: "0",
    border: "0",
    boxSizing: "border-box",
    visibility: "hidden",
    pointerEvents: "none",
    zIndex: "-1",
  });
}

// Finds out which dot this browser shows in a password box: some use a small
// one and some a much wider one. A password box full of made-up letters says how
// wide its dots are, and the small and the wide dot are measured next to it. In
// an ordinary font, because in some others both are the same width.
function findPasswordDot() {
  const count = 100;
  const plainStyles = {
    position: "fixed", top: "0", left: "0", width: "20px", minWidth: "0", padding: "0", border: "0",
    visibility: "hidden", font: "16px sans-serif", letterSpacing: "0", whiteSpace: "pre",
  };
  const probe = document.createElement("input");
  probe.type = "password";
  probe.autocomplete = "off";
  probe.tabIndex = -1;
  probe.setAttribute("aria-hidden", "true");
  probe.value = "x".repeat(count);
  Object.assign(probe.style, plainStyles);
  document.body.append(probe);
  const wanted = probe.scrollWidth;
  probe.remove();

  const ruler = document.createElement("span");
  Object.assign(ruler.style, plainStyles, { width: "auto" });
  document.body.append(ruler);
  let closest = Infinity;
  for (const dot of ["\u2022", "\u25cf"]) {
    ruler.textContent = dot.repeat(count);
    const difference = Math.abs(ruler.getBoundingClientRect().width - wanted);
    // A pixel or two is only rounding, and then the first one stays.
    if (difference < closest - 2) {
      closest = difference;
      passwordDot = dot;
    }
  }
  ruler.remove();
}

// The text as it looks in the box. A password is only ever dots, so the real
// one is never copied anywhere.
function shownText(field) {
  if (field.type === "password") {
    if (passwordDot === null) {
      findPasswordDot();
    }
    return passwordDot.repeat(field.value.length);
  }
  return field.value;
}

// The place of the letters from one position to another in the hidden copy.
// The last one asked for, when they are on more than one line.
function letterBox(textNode, from, to, shouldTakeLast) {
  const range = document.createRange();
  range.setStart(textNode, from);
  range.setEnd(textNode, to);
  let boxes = [...range.getClientRects()];
  if (boxes.length === 0) {
    return range.getBoundingClientRect();
  }
  // Safari adds a box with no width at the end of the row above for the first
  // letter after a line break.
  const wideBoxes = boxes.filter((box) => {
    return box.width > 0;
  });
  if (wideBoxes.length > 0) {
    boxes = wideBoxes;
  }
  if (shouldTakeLast) {
    return boxes[boxes.length - 1];
  }
  return boxes[0];
}

// How much room there is inside a box's border: { width, height }. Browsers
// don't agree on what clientWidth means for a one-line box (some take the
// padding off), so there it is worked out from the outside. A textarea's does
// what it should, and leaves out its scroll bar.
function innerSize(field, style) {
  if (field instanceof HTMLTextAreaElement) {
    return { width: field.clientWidth, height: field.clientHeight };
  }
  return {
    width: field.offsetWidth - Number.parseFloat(style.borderLeftWidth) - Number.parseFloat(style.borderRightWidth),
    height: field.offsetHeight - Number.parseFloat(style.borderTopWidth) - Number.parseFloat(style.borderBottomWidth),
  };
}

// Works out where the line goes, in pixels from the box's inner corner, and
// whether it can be seen there: { x, y, height, isInView, isAtWrap }. isAtWrap
// is true where a long line wraps, so the cursor could be on either row.
function measureCaret(field, style) {
  const isMultiline = field instanceof HTMLTextAreaElement;
  if (mirror === null) {
    makeMirror();
  }
  for (const name of COPIED_STYLES) {
    mirror.style[name] = style[name];
  }
  if (isMultiline) {
    mirror.style.whiteSpace = "pre-wrap";
    mirror.style.overflowWrap = "break-word";
  } else {
    mirror.style.whiteSpace = "pre";
    mirror.style.overflowWrap = "normal";
  }
  const inner = innerSize(field, style);
  mirror.style.width = `${inner.width}px`;
  document.body.append(mirror);

  // A plain letter says how tall the line is.
  mirror.textContent = "x";
  const height = letterBox(mirror.firstChild, 0, 1, false).height;

  const text = shownText(field);
  const position = field.selectionStart;
  const isRightToLeft = style.direction === "rtl";
  const isLineStart = position === 0 || text[position - 1] === "\n";
  const isLineEnd = position === text.length || text[position] === "\n";
  let box = null;
  let edge = "left";
  let isAtWrap = false;
  if (isLineStart && isLineEnd) {
    // An empty line has no letters to go by, so a stand-in is put there. In a
    // one-line box it has no width, so centred text stays centred.
    const standIn = document.createElement("span");
    standIn.style.letterSpacing = "0";
    standIn.textContent = "\u200b";
    if (isMultiline) {
      standIn.textContent = "x";
    }
    mirror.textContent = text.slice(0, position);
    mirror.append(standIn);
    box = letterBox(standIn.firstChild, 0, 1, false);
  } else {
    mirror.textContent = text;
    if (isLineEnd) {
      box = letterBox(mirror.firstChild, position - 1, position, true);
      edge = "right";
    } else {
      box = letterBox(mirror.firstChild, position, position + 1, false);
      if (isMultiline && !isLineStart) {
        const boxBefore = letterBox(mirror.firstChild, position - 1, position, true);
        isAtWrap = boxBefore.top + boxBefore.height / 2 < box.top;
      }
    }
  }
  if (isRightToLeft) {
    if (edge === "left") {
      edge = "right";
    } else {
      edge = "left";
    }
  }
  const mirrorBox = mirror.getBoundingClientRect();
  // Nothing that was typed is left lying around in the page.
  mirror.textContent = "";
  mirror.remove();

  const paddingLeft = Number.parseFloat(style.paddingLeft);
  const paddingRight = Number.parseFloat(style.paddingRight);
  const paddingTop = Number.parseFloat(style.paddingTop);
  const paddingBottom = Number.parseFloat(style.paddingBottom);
  const leftEdge = paddingLeft - CARET_WIDTH / 2;
  const rightEdge = inner.width - paddingRight - CARET_WIDTH;
  let x = box[edge] - mirrorBox.left - field.scrollLeft - CARET_WIDTH / 2;
  let isInView = true;
  if (isMultiline) {
    // Spaces at the end of a full line hang over the edge; the cursor doesn't.
    x = Math.min(x, rightEdge);
  } else {
    // Part of a long text can be scrolled out of sight, and the cursor with it.
    isInView = x > leftEdge - CARET_WIDTH && x < rightEdge + CARET_WIDTH;
    x = Math.max(leftEdge, Math.min(x, rightEdge));
  }
  let middle = paddingTop + (inner.height - paddingTop - paddingBottom) / 2;
  if (isMultiline) {
    middle = box.top + box.height / 2 - mirrorBox.top - field.scrollTop;
  }
  return { x, y: middle - height / 2, height, isInView, isAtWrap };
}

// Everything that can move the cursor, to see whether it has to be measured
// again.
function readState(field, style) {
  const looks = COPIED_STYLES.map((name) => {
    return style[name];
  });
  return {
    type: field.type,
    looks: looks.join("|"),
    value: field.value,
    start: field.selectionStart,
    end: field.selectionEnd,
    scrollLeft: field.scrollLeft,
    scrollTop: field.scrollTop,
    width: field.offsetWidth,
    height: field.offsetHeight,
    innerWidth: field.clientWidth,
  };
}

// Whether two such states are the same.
function isSameState(first, second) {
  if (first === null) {
    return false;
  }
  return Object.keys(second).every((name) => {
    return first[name] === second[name];
  });
}

// Sets inline styles on the box, and notes how they read back.
function setStyles(styles) {
  Object.assign(active.field.style, styles);
  for (const name of Object.keys(styles)) {
    active.stylesSet[name] = active.field.style[name];
  }
}

// Gives the box its own styles, and so its own cursor, back. A style that
// something else has changed since is left as it is.
function putStylesBack() {
  if (!active.isDrawn) {
    return;
  }
  for (const name of BORROWED_STYLES) {
    if (active.field.style[name] === active.stylesSet[name]) {
      active.field.style[name] = active.stylesBefore[name];
    }
  }
  active.isDrawn = false;
  active.lastState = null;
}

// Hides the box's own cursor and gets it ready for the line.
function borrowStyles() {
  active.stylesBefore = {};
  for (const name of BORROWED_STYLES) {
    active.stylesBefore[name] = active.field.style[name];
  }
  setStyles({
    backgroundImage: "linear-gradient(currentColor, currentColor)",
    backgroundRepeat: "no-repeat",
    caretColor: "transparent",
  });
  active.isDrawn = true;
}

// Puts the line where it is now, or hides it for a blink.
function drawLine() {
  const { field, shown, isBlinkedOff } = active;
  if (field.style.backgroundImage !== active.stylesSet.backgroundImage) {
    // Something else gave the box a background, so the line can't be seen.
    putStylesBack();
    return;
  }
  let size = `${CARET_WIDTH}px ${shown.height}px`;
  if (isBlinkedOff || !active.target.isInView) {
    size = "0 0";
  }
  setStyles({ backgroundSize: size, backgroundPosition: `${shown.x}px ${shown.y}px` });
}

// Starts the blinking again from "on".
function restartBlink() {
  window.clearInterval(active.blinkTimer);
  active.isBlinkedOff = false;
  active.blinkTimer = window.setInterval(function blink() {
    if (active.isDrawn) {
      active.isBlinkedOff = !active.isBlinkedOff;
      drawLine();
    }
    // Some changes come without an event: a script that empties the box, say.
    askForUpdate();
  }, BLINK_MILLISECONDS);
}

// Looks at the box and moves the line one step nearer to where it belongs.
// Runs once per frame, and only while there is something to do.
function update(now) {
  active.frame = null;
  const { field } = active;
  if (!field.isConnected || document.activeElement !== field) {
    stop();
    return;
  }
  const canDraw = !shouldStayStill() && isTextBox(field) && !field.readOnly && field.selectionStart !== null
    && field.selectionStart === field.selectionEnd && !isFilledIn(field);
  if (!canDraw) {
    putStylesBack();
    return;
  }
  const style = window.getComputedStyle(field);
  if (!active.isDrawn && style.backgroundImage !== "none") {
    return;
  }
  if (field instanceof HTMLTextAreaElement && (field.wrap === "off" || ["pre", "nowrap"].includes(style.whiteSpace))) {
    putStylesBack();
    return;
  }

  const state = readState(field, style);
  if (!isSameState(active.lastState, state)) {
    const { lastState } = active;
    const target = measureCaret(field, style);
    if (target.isAtWrap) {
      putStylesBack();
      return;
    }
    if (!active.isDrawn) {
      borrowStyles();
    }
    if (lastState === null) {
      // The first time it simply appears.
      active.shown = { ...target };
    } else {
      // Text that is scrolled takes the line along. When it is typing that
      // scrolls it, the line stays near the edge instead.
      if (state.value === lastState.value && state.start === lastState.start) {
        active.shown.x -= state.scrollLeft - lastState.scrollLeft;
        active.shown.y -= state.scrollTop - lastState.scrollTop;
      }
      active.shown.height = target.height;
    }
    active.target = target;
    active.lastState = state;
    active.lastStepAt = null;
    restartBlink();
  }

  // The same share of what is left goes for every millisecond, whatever the
  // screen's frame rate. The first frame counts as one of a 60 Hz screen.
  let elapsed = 1000 / 60;
  if (active.lastStepAt !== null) {
    elapsed = now - active.lastStepAt;
  }
  active.lastStepAt = now;
  const share = 1 - Math.exp(-elapsed / GLIDE_MILLISECONDS);
  const { shown, target } = active;
  shown.x += (target.x - shown.x) * share;
  shown.y += (target.y - shown.y) * share;
  if (Math.abs(target.x - shown.x) < CLOSE_ENOUGH && Math.abs(target.y - shown.y) < CLOSE_ENOUGH) {
    shown.x = target.x;
    shown.y = target.y;
  } else {
    askForUpdate();
  }
  drawLine();
}

// Has update() run on the next frame, once however often it is asked.
function askForUpdate() {
  if (active !== null && active.frame === null) {
    active.frame = window.requestAnimationFrame(update);
  }
}

// Lets go of the box that had the focus.
function stop() {
  if (active === null) {
    return;
  }
  putStylesBack();
  window.clearInterval(active.blinkTimer);
  if (active.frame !== null) {
    window.cancelAnimationFrame(active.frame);
  }
  active.sizeWatcher.disconnect();
  active = null;
}

// Takes on the box that has just got the focus.
function start(field) {
  stop();
  active = {
    field,
    isDrawn: false,
    stylesBefore: {},
    stylesSet: {},
    lastState: null,
    lastStepAt: null,
    shown: null,
    target: null,
    isBlinkedOff: false,
    blinkTimer: null,
    frame: null,
    sizeWatcher: new ResizeObserver(askForUpdate),
  };
  active.sizeWatcher.observe(field);
  restartBlink();
  askForUpdate();
}

// Starts watching the page's text boxes.
export function startSmoothCaret() {
  document.addEventListener("focusin", function handleFocusIn(event) {
    if (isTextBox(event.target)) {
      start(event.target);
    } else {
      stop();
    }
  });
  document.addEventListener("focusout", stop);
  for (const eventName of ["input", "selectionchange", "keydown", "keyup", "pointerdown", "pointerup", "scroll", "change"]) {
    document.addEventListener(eventName, askForUpdate, { capture: true, passive: true });
  }
  // A font that arrives late moves the letters without changing the text.
  if (document.fonts) {
    document.fonts.addEventListener("loadingdone", function handleFonts() {
      if (active !== null) {
        active.lastState = null;
        askForUpdate();
      }
    });
  }
  if (document.activeElement !== null && isTextBox(document.activeElement)) {
    start(document.activeElement);
  }
}
```

## Checks

Before calling it done, try these in each browser the site supports:

- Type quickly, hold a letter down, hold Backspace. The line glides, and never
  ends up away from the text.
- Arrow keys, Home, End, and a click in the middle of a word.
- A text longer than the box: type past the end, go back to the start, and scroll.
- A textarea: Enter, empty lines, the start of a line after Enter, a line that
  wraps (press End on it too), and a scroll bar.
- A long password, typed to the end and then clicked in the middle.
- A centred box, a box with wide letter spacing, and an empty box
  with a placeholder.
- Select some text, then type over it. No line shows while text is selected.
- Go to another window and back. The line goes and comes back.
- A form that empties its box after sending.
- A box the browser fills in by itself, and then edited.
- Reduced motion on: the browser's own cursor, exactly as before.
- Dark and light mode: the line has the colour of the text.
- A phone: the cursor can still be dragged, and selection handles still show.

To check the place exactly, take a picture of the box with the drawn line, then
hide the line, set `caret-color` back, and take another. The two should be within
a pixel of each other.
