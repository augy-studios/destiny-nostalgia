# Code style

This is an open source project, so anyone may read the code at any time.
Write it so that someone with a basic understanding of JavaScript (or SQL,
HTML and CSS) can follow it at a glance, without knowing any shortcuts.

## Names

- Every name is one or more **whole words**: no single letters and no short
  forms. `index`, not `i`; `element`, not `el`; `button`, not `btn`;
  `request` and `response`, not `req` and `res`; `context`, not `ctx`;
  `error`, not `err` or `e`; `event`, not `e` or `ev`; `count`, not `n`;
  `value`, not `v`; `previous`, not `prev`; `message`, not `msg`.
- Variables and functions are **camelCase** (`weaponNames`,
  `loadWeaponNames`). Classes are **PascalCase** (`GameSession`).
  Constants that never change may be **UPPER_SNAKE_CASE** made of whole
  words (`MAX_GUESS_LENGTH`).
- A name says what the thing is or does: `wrongGuesses`, not `list`;
  `isPictureOpen`, not `flag`. Yes-or-no values start with `is`, `has`,
  `can` or `should`.
- Well-known words stay as they are: `id`, `url`, `html`, `json`, `api`,
  `sql`, `uuid`, `rgb` (inside camelCase: `pageUrl`, `questionHtml`).
- Loop counters are whole words too: `for (let index = 0; ...)`,
  `for (const weapon of weapons)`.
- Names coming from outside the code keep their outside spelling: database
  columns (`weapon_type`, `class_slug`), Bungie's fields, HTTP headers, DOM
  APIs, and the compact keys of stored data (below).

## No shorthand

Write what the code does in full:

- No `condition ? a : b`. Use `if` / `else` (inside a template string, work
  the value out first in a variable above it, then use the variable).
- No `&&` or `||` to run something or to pick a default:
  `if (button) { button.disabled = true; }`, not `button && (button.disabled = true)`;
  and `let name = savedName; if (!name) { name = "Guardian"; }`, not
  `const name = savedName || "Guardian"`. `&&` and `||` are fine inside an
  `if` condition, where they read as "and" and "or".
- No `??` and no optional chaining `?.`: check for `null` / `undefined`
  with an `if` first.
- No one-line arrow functions that return without saying so. Write the
  braces and the `return`: `(weapon) => { return weapon.name; }`. Better
  still, a named `function` when it is more than a line or two.
- No `i++`, `i--`, `+=` tricks inside other expressions. Write
  `index = index + 1` (or `index += 1` on its own line).
- No `!!value` to make a yes-or-no value: `Boolean(value)`.
- No comma expressions, no assignments inside conditions, no `void`.
- Every `if`, `else`, `for` and `while` has braces, even for one line.

## Comments

- Each file starts with a short comment that says what it is for.
- Every function longer than a few lines, every exported function, and
  every block that does something not obvious has a comment above it that
  says, in plain English, what it does and why: its inputs, what it returns
  and anything surprising.
- Comments explain the reason, not the syntax.

## Stored data with short keys

Some data is stored in the database, in replays and in share links in a
compact form with one-letter keys (for example a Flavour Text question is
`{ f, n, l, e, m, t, w, s, g }`). These keys are **kept as they are**, so
that games, replays and leaderboard checks already saved still work. Every
such key is documented in a comment where the format is defined, and code
reads it into a clearly named variable straight away
(`const flavourText = question.f;`).

## Behaviour

Readability changes never change what the code does. Game rules in
`main-site/js/games/` must stay exactly deterministic: the same seed gives
the same game, and the browser and the server must always agree on a score.
Run `node scripts/test-engine.mjs` after any change.

## API data

Each endpoint returns only the fields the site actually uses, never whole
database rows (`select=*`). Anything that belongs to someone (an account,
their questions, their games and scores) is returned only to its owner: the
signed-in user, or for games played without signing in, the browser that
started them (its client key). Admin endpoints check the admin flag first.
Public data (the info base, leaderboards, shared replays) stays public.
