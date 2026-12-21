# Fishing: build plan (three builders in parallel, then the lead)

Worktree: `/home/user/fishing-wt` (branch `fishing`, from `origin/main`). Builders never
commit, push, stash or reset; the lead commits. Nobody touches
`/home/user/destiny-nostalgia` or `/home/user/raid-games-wt`.

Read first: `FISHING.md` (the owner's decisions at its end win over everything),
`fish.json`, `mechanics.md`, `art.md`, `docs/code-style.md`, and
`/home/user/raid-games-wt/assets-inbox/research/ENGINE.md` (read only).

**Code style binds every line** (`docs/code-style.md`): whole-word camelCase names
(`index`, `event`, `error`, `element`, never `i`, `e`, `err`, `el`); no `a ? b : c`;
no `??`, no `?.`; no `&&` / `||` to run code or pick defaults (fine inside an `if`);
no arrow function without braces and `return`; braces on every `if/else/for/while`;
`Boolean(x)` not `!!x`; a comment at the top of every file and above every function.
Player-facing text is friendly and casual ("Line's out. Keep an eye on the bobber.").

---

## 1. Decisions in one place

| Question | Decision |
|---|---|
| Where it lives | A standalone screen inside the existing **games view**, at `/games/fishing`. It is **not** a registry game: nothing is added to `js/games/index.js`, `js/play/host.js`, the engine, the API's game endpoints, the leaderboards or the party lobby. So no seed, no GameSession, no score, no ranking, no submit. |
| Routes | `/games/fishing` pond picker, `/games/fishing/edz`, `/games/fishing/nessus`, `/games/fishing/throne-world` a pond, `/games/fishing/journal` the journal. Unknown sub-paths go to the picker with `navigate(..., { replace: true })`. Moving between them uses `navigate()` (pushState), so Back works. |
| How the router reaches it | `js/games.js` `render()` checks `gameId === "fishing"` **before** `getGame()` and opens the fishing screen with `routeParts().slice(2)`. `vercel.json` already rewrites `/games/fishing` to `api/page` and `/games/fishing/*` to the page; no rewrite change. `router.js`, `app.js`, `tray.js` stay untouched (the `games` view already owns `/games/...`). |
| Gallery | One extra card, appended after the registry cards, drawn by `js/games.js` from a constant (no registry entry). Buttons: **Go fishing** and **Journal**. No Leaderboard or Play together button. Existing cards are unchanged. |
| Link preview | `api/page.js` `gamePreview()` gets a small `if (gameId === "fishing")` branch with the title, blurb and `/images/games/fishing.webp`. |
| Storage | `localStorage` (like the rest of the site), key `destinycorridors.fishing.journal`, whole-word JSON (section 6). Options key `destinycorridors.fishing.options` (`{ relaxedHook }`). |
| Three.js | The same vendored build Destinillion lazy-loads: `/vendor/three/three.journey.r187.min.js`, loaded with `await import(threeUrl)` only when a pond or the journal opens. **Only its 57 exports may be used** (list in `main-site/vendor/three/README.md`): there is no `Fog`, `DirectionalLight`, `AmbientLight`, `LatheGeometry`, `ShapeGeometry` or render target. Fog works as a plain object `{ isFog: true, name: "", color: new THREE.Color(...), near, far }` (checked headless in this container: the far pixel came out fog-coloured). Use `HemisphereLight` + a far `PointLight` (decay 0) as the sun. A test checks every `THREE.Name` used against the export list. |
| Offline | The Three.js file is already on sw.js `JOURNEY_FILES`, so `warmDestinillionAssets(offlineFiles())` from `js/offline-warm.js` keeps it. Everything else (fishing modules, CSS, images) goes on `PRECACHE` (lead). |
| CSS | Two new files, each loaded lazily by the module that needs it with a small `ensureStylesheet(href)` helper (adds one `<link>` once and resolves on load or error), so `index.html` is not touched: `css/fishing.css` (builder 3, screen/UI) and `css/fishing-scene.css` (builder 2, scene container and still view). The lead may move them into `index.html` later. |
| Sounds | 15 named slots (section 10), files `main-site/sounds/fishing/<slot>.mp3`. A slot plays only if it is listed in `DELIVERED_SOUNDS` (empty now), so missing files make no requests and no 404s. The owner's clips arrive later; the lead adds the file, the name and the precache line together. |
| Weekly Exotic pond, Fishing Rally points, Aquarium tank | Left out of v1 (optional ideas from FISHING.md 5/6). |
| Accessibility extra | A "More time to hook" option (off by default) doubles both hook windows (0.9 s / 2.4 s) for players who need it; the owner's timings stay the default. The lead can drop it. |

---

## 2. File layout and ownership (no file is shared between builders)

All new code goes in a new folder `main-site/js/fishing/`.

| File | Owner | What it is |
|---|---|---|
| `js/fishing/fish-data.js` | 1 | Ponds, rarities, the 32 fish (pure data + lookups). |
| `js/fishing/rules.js` | 1 | Timings, odds, rolls, hook judging (pure). |
| `js/fishing/focus-meter.js` | 1 | The Focused Fishing meter object (pure, swappable for a party meter). |
| `js/fishing/session.js` | 1 | The fishing state machine (`FishingSession`), clock and random injected. |
| `js/fishing/journal.js` | 1 | Journal storage, progress, badges. |
| `js/fishing/party-wire.js` | 1 | Pure message builders/readers for the later party layer. No networking. |
| `scripts/test-fishing.mjs` | 1 | The tests (section 13). |
| `js/fishing/scene.js` | 2 | `createPondScene()`: renderer, camera, loop, motion, WebGL loss, still view. |
| `js/fishing/scene-ponds.js` | 2 | The three pond builders (water, sky, rocks, trees, light, backdrop). |
| `js/fishing/scene-gear.js` | 2 | Rod, line, bobber, splash and ripples. |
| `js/fishing/fish-models.js` | 2 | `FISH_RECIPES` (pure data) and `buildFishModel()` (procedural fish + rarity glow). |
| `js/fishing/fish-thumbnails.js` | 2 | Small offscreen renderer that turns a fish into a data-URL picture. |
| `css/fishing-scene.css` | 2 | Scene container, canvas, still view. |
| `js/fishing/screen.js` | 3 | `mountFishing()`: the fishing screen shell, sub-routes, wiring of session, scene, journal, sounds. |
| `js/fishing/pond-view.js` | 3 | The pond HUD: action button with hold ring, status, live regions, focus meter, catch card, pickup button, party feed. |
| `js/fishing/journal-view.js` | 3 | The journal page: tabs, progress, badges, card grid, detail. |
| `js/fishing/fishing-sounds.js` | 3 | Sound slots on top of `js/sound.js`. |
| `css/fishing.css` | 3 | Everything the screen, picker and journal draw. |
| `js/games.js` (edit) | 3 | Fishing route + gallery card. |
| `api/page.js` (edit) | 3 | Fishing link preview. |
| `images/fishing/*.webp`, `images/fishing/CREDITS.md`, `images/games/fishing.webp` | 3 | Art copied from the reference folder (section 12). |
| `sounds/fishing/CREDITS.md` | 3 | Lists the 15 expected slot files and where they will come from. No mp3 yet. |
| `sw.js`, `README.md`, `main-site/README.md`, `scripts/README.md`, `js/sound.js`, `js/home.js` | lead | See section 15. Builders do not edit these (and nobody bumps `VERSION` before the lead). |

Import graph (arrows = "imports"): `games.js -> fishing/screen.js -> {pond-view, journal-view, fishing-sounds, session, journal, fish-data, focus-meter}`;
`screen.js` and `journal-view.js` dynamic-import `scene.js` / `fish-thumbnails.js`;
`scene.js -> {scene-ponds, scene-gear, fish-models, fish-data, rules}`; `fish-thumbnails.js -> {fish-models, fish-data}`;
`session.js -> {rules, focus-meter, fish-data}`; `journal.js -> fish-data`; `party-wire.js -> {fish-data, rules}`; `fishing-sounds.js -> ../sound.js`.
Builder 1's modules and `fish-models.js`'s `FISH_RECIPES`, `fishing-sounds.js`'s `SOUND_SLOTS` must be importable in Node (no `window`/`document` at import time) because the tests import them.

**Order inside the parallel work**: builder 1 lands `fish-data.js` and `rules.js` (with `TIMINGS`) first (they are small) so builders 2 and 3 can import the real thing. Until then they code against the interfaces below.

---

## 3. Data (`fish-data.js`, builder 1)

```js
export const PONDS = [
  { id: "edz", name: "The Outskirts", place: "European Dead Zone", shortName: "EDZ" },
  { id: "nessus", name: "The Cistern", place: "Nessus", shortName: "Nessus" },
  { id: "throne-world", name: "The Miasma", place: "Savathûn's Throne World", shortName: "Throne World" },
];
export const RARITIES = [ // in order, lowest first
  { id: "uncommon", name: "Uncommon", colour: "#366f42", glow: "#5fd17a" },
  { id: "rare", name: "Rare", colour: "#5076a3", glow: "#6aa8ff" },
  { id: "legendary", name: "Legendary", colour: "#522f65", glow: "#b57cff" },
  { id: "exotic", name: "Exotic", colour: "#ceae33", glow: "#ffd84a" },
];
export const FISH = [ /* 32 entries, in fish.json order */
  { id: "hadrian-koi", name: "Hadrian Koi", rarity: "uncommon", ponds: ["edz", "nessus", "throne-world"],
    recordHash: 1184450997, namedAfter: "Hadrian-A", note: null },
  ...
];
export function pondById(pondId)      // the PONDS entry or null
export function rarityById(rarityId)  // the RARITIES entry or null
export function fishById(fishId)      // the FISH entry or null
export function fishForPond(pondId)   // FISH entries found in that pond, in FISH order
export function fishForPondAndRarity(pondId, rarityId)
```

- `id` is fish.json's `slug`. `rarity` is `tierTypeName` lower-cased. `ponds`: "Any" = all three; "EDZ"/"Nessus"/"Throne World" map to the ids; **Kheprian Axehead = all three** (the later game state, FISHING.md section 3).
- `namedAfter`: only when fish.json has `weapon_in_manifest: true` and the pun is not marked "inferred" (so not Traxian Toad, not Ignition Toad), plus Gnawing Hun Gar (Gnawing Hunger) and Drangelfish (Drang), which Destinypedia confirms. Otherwise `null`.
- `note`: a short friendly line for the three location Exotics about their Broken Blade (Cunning for Alpha-Betta, Ambition for Placoderm, Strife for Mothcarp; source PC Gamer); Kheprian: "The one Exotic that turns up at every pond." Others `null`.
- Each pond must come out as 4 Uncommon + 8 Rare + 5 Legendary + 2 Exotic = 19 (FISHING.md section 3 lists them).

---

## 4. Rules (`rules.js`, builder 1, pure)

```js
export const TIMINGS = {
  chargeMilliseconds: 600,          // hold to cast (owner)
  castSettleMilliseconds: 1000,     // line flies, bobber settles
  biteDelayMinimumMilliseconds: 4000, biteDelayMaximumMilliseconds: 14000, // uniform, counted from the bobber settling (owner)
  perfectWindowMilliseconds: 450,   // hook at 0 <= t < 450 after the bite: Perfect Catch (owner)
  normalWindowMilliseconds: 1200,   // 450 <= t < 1200: normal catch; t >= 1200: Empty Hook (owner)
  landingMilliseconds: 800,         // fish arcs onto the bank
  autoPickupMilliseconds: 5000,     // a landed fish picks itself up after this
};
export const WEIGHT = { minimumKilograms: 1, maximumKilograms: 25, largeKilograms: 18 };
// Basis points out of 10000 (FISHING.md table).
export const RARITY_ODDS = {
  normal:  { uncommon: 5500, rare: 3700, legendary: 750,  exotic: 50 },
  perfect: { uncommon: 3500, rare: 4500, legendary: 1700, exotic: 300 },
};
// Each Focused Fishing tier (0 to 5) moves this much out of Uncommon.
export const FOCUS_TIER_SHIFT = { uncommon: -130, legendary: 100, exotic: 30 };

export function rarityOdds({ isPerfect, focusTier })   // -> { uncommon, rare, legendary, exotic }, always sums to 10000
export function rollRarity(random, { isPerfect, focusTier }) // random() is 0 <= x < 1; integer draw over 10000
export function rollFish(random, pondId, rarityId)     // uniform over fishForPondAndRarity
export function rollWeight(random, isPerfect)          // kg, one decimal, 1.0 to 25.0
export function isLargeWeight(weightKilograms)         // >= 18
export function rollBiteDelay(random)                  // integer ms, 4000 to 14000
export function judgeHook(elapsedMilliseconds, hookWindowScale) // "perfect" | "normal" | "empty"; scale 1 (default) or 2
export function rollCatch(random, { pondId, isPerfect, focusTier })
  // -> { fishId, pondId, rarity, weightKilograms, isLarge, isPerfect }
```

- At tier 5: normal 48.5 / 37 / 12.5 / 2.0 %, perfect 28.5 / 45 / 22 / 4.5 %.
- Weight **[design choice]**: `1 + 24 * Math.pow(random(), exponent)` rounded to 0.1 kg, exponent 2 for a normal catch (about 16% large, mean about 9 kg) and 1 for a Perfect Catch (about 29% large, mean about 13 kg). Same range for every species.
- Hook windows with scale 2: perfect below 900 ms, normal below 2400 ms.

---

## 5. Focused Fishing (`focus-meter.js`, builder 1)

```js
export const FOCUS_MAXIMUM = 100;
export const FOCUS_SECTIONS = 5;                 // tier = floor(value / 20), 0 to 5
export const FOCUS_GAIN = { legendary: 10, exotic: 25 }; // Uncommon/Rare and Perfect add nothing
export function createFocusMeter()
  // -> { getValue(), getTier(),
  //      recordCatch(rarityId) -> { value, tier, previousTier },  (caps at 100)
  //      setValue(value),   (clamped 0..100; for a party layer that receives the shared value)
  //      reset(),
  //      onChange(listener) -> unsubscribe }   listener({ value, tier, previousTier })
```

Solo: one local meter, no drain, reset when the pond changes (and naturally on reload). The
session only talks to this interface, so the later party layer swaps in a shared meter
(section 11) without touching the session.

---

## 6. The state machine (`session.js`, builder 1)

```js
export class FishingSession {
  constructor({ pondId, clock, wallClock, random, focusMeter, hookWindowScale })
    // clock: { now() (monotonic ms), setTimeout(callback, ms) -> id, clearTimeout(id) }; default performance.now + window timers
    // wallClock: () => epoch ms for caughtAt (default Date.now); random: default Math.random
    // focusMeter: default createFocusMeter(); hookWindowScale: 1 (default) or 2
  on(eventName, handler) -> unsubscribe
  press(atTime)     // pointerdown / keydown (not auto-repeat). atTime optional (event.timeStamp, same base as performance.now)
  release(atTime)   // pointerup / pointercancel / keyup / window blur
  activate(atTime)  // one "click" with no press/release before it (screen reader, switch access):
                    // idle -> casts at once; casting/waiting -> early Empty Hook; bite -> hook; landed -> pick up
  pickUp()          // tap on the fish or the Pick up button
  reelIn(reason)    // "pond" | "hidden" | "leave": quietly winds in (no Empty Hook, no miss sound); a landed fish is picked up
  setPond(pondId)   // reelIn("pond"), focusMeter.reset(), emits "pond"; throws on an unknown pond
  setFocusMeter(meter)
  setHookWindowScale(scale)
  getSnapshot()     // { state, pondId, chargeProgress 0..1, stateStartedAt, biteStartedAt, landedCatch, focusValue, focusTier }
  destroy()         // clears every timer and listener; picks up a landed fish first
}
```

States and transitions (all times from `TIMINGS`):

```
idle --press--> charging --(held 600 ms)--> casting --(1000 ms)--> waiting --(bite delay 4-14 s)--> bite
charging --release before 600 ms--> idle                      ("charge-cancel": "Hold it a little longer")
casting/waiting --press--> idle                               ("empty", reason "early")
bite --press at t < 450--> hooked (perfect)
bite --press at 450 <= t < 1200--> hooked (normal)
bite --no press by t = 1200--> idle                           ("empty", reason "late")
hooked --(catch rolled at once)--> landing --(800 ms)--> landed
landed --press / pickUp / activate / auto after 5000 ms--> idle   ("pickup"; that press does not start a new charge)
any --reelIn / setPond--> idle                                 ("reel-in")
```

- The cast fires when the hold reaches 600 ms, without waiting for the release (Destiny's hold ring). The releasing of that press is ignored.
- The hook is judged on the press's own `atTime` minus `biteStartedAt`, so a slow frame does not cost a Perfect.
- A miss costs nothing: the player can cast again straight away.

Events (`on(name, handler)`, payload in braces):

| Event | Payload | Fired when |
|---|---|---|
| `state` | `{ state, previousState }` | every transition |
| `charge-start` / `charge-cancel` | `{}` | hold starts / is let go early |
| `cast` | `{}` | hold completed, line flies |
| `line-out` | `{}` | bobber settles (the plop) |
| `bite` | `{ perfectMilliseconds, normalMilliseconds }` | bobber goes under |
| `hook` | `{ quality: "perfect" \| "normal", reactionMilliseconds }` | good press |
| `catch` | `{ catchRecord }` | right after `hook`; the fish is decided |
| `empty` | `{ reason: "early" \| "late" }` | Empty Hook |
| `land` | `{ catchRecord }` | fish on the bank (800 ms after hook) |
| `pickup` | `{ catchRecord, isAuto }` | fish collected |
| `reel-in` | `{ reason }` | quiet wind-in |
| `pond` | `{ pondId }` | pond changed |
| `focus` | `{ value, tier, previousTier }` | meter changed (forwarded from the meter) |

`catchRecord = { fishId, pondId, rarity, weightKilograms, isLarge, isPerfect, caughtAt }` (caughtAt from `wallClock`).
The session adds the catch to the focus meter at `catch`. **The screen writes it to the journal at `catch`**
(so closing the tab during the flop loses nothing) and shows the result card at `pickup`.

---

## 7. Journal (`journal.js`, builder 1)

Stored under `destinycorridors.fishing.journal`:

```js
{ version: 1,
  fish: { "<fishId>": { count, heaviestKilograms, firstCaughtAt, lastCaughtAt, largeCount, perfectCount, ponds: ["edz"] } },
  totalCount, largeCount, perfectCount }
```

```js
export const JOURNAL_STORAGE_KEY = "destinycorridors.fishing.journal";
export const BADGES = [...];  // definitions below
export function createJournal({ storage })   // storage: localStorage-like; default window.localStorage, read inside try
  // -> { getData(), entryFor(fishId) -> entry | null, isCaught(fishId),
  //      recordCatch(catchRecord) -> { entry, isFirst, isNewHeaviest, newBadges: [badgeId] },  (unknown fish -> null, nothing saved)
  //      summary() -> { speciesCaught, speciesTotal, totalCount, largeCount, perfectCount,
  //                     ponds: { [pondId]: { found, total } }, rarities: { [rarityId]: { found, total } } },
  //      badges() -> [{ id, title, description, progress, goal, stepIndex, stepCount, isDone }],
  //      canSave(), clear(), onChange(listener) -> unsubscribe }  (also fires on the window "storage" event from another tab)
```

- Unreadable JSON: the raw text is kept under `destinycorridors.fishing.journal.broken` and a fresh journal starts. A `setItem` that throws (private mode, full storage) keeps the journal in memory and `canSave()` turns false, so the screen can say "Your journal can't be saved on this device right now."
- Pond progress (picker and journal) counts the pond's 17 non-Exotic fish; a caught Exotic shows as a gold star on its pond. Rarity progress counts all fish of that rarity.
- Badges (personal only, named after the real triumphs, steps are **[design choice]**):

| id | title | goal |
|---|---|---|
| `edz-angler`, `nessus-angler`, `throne-world-angler` | EDZ Angler, Nessus Angler, Throne World Angler | every Rare and Legendary fish of that pond (13) |
| `uncommon-angler`, `rare-angler`, `legendary-angler`, `exotic-angler` | Uncommon / Rare / Legendary / Exotic Angler | every fish of that rarity (4 / 14 / 10 / 4) |
| `gotta-hook-em-all` | Gotta Hook 'Em All | all 32 |
| `hook-line-sinker` | Hook, Line, Sinker | total catches, steps 1, 10, 25, 50, 100 |
| `bigger-tank` | We're Gonna Need a Bigger Tank | fish of 18 kg or more, steps 1, 5, 10, 25, 50 |

---

## 8. Scenes, gear, fish (builder 2)

### 8.1 `scene.js`

```js
export const THREE_URL = "/vendor/three/three.journey.r187.min.js";
export function offlineFiles()   // [THREE_URL]
export async function createPondScene(container, { pondId, reducedMotion, quality, threeUrl, imageBase })
  // imageBase default "/images/fishing/"; quality "high" | "medium" | "low", guessed like destinillion-journey.js guessQuality()
  // resolves once the first frame is drawn (or the still view is up)
controller = {
  setPond(pondId) -> Promise,          // swaps the pond in the same renderer; old pond fully disposed
  startCharge(), cancelCharge(),       // rod draws back / relaxes
  cast() -> Promise,                   // rod whips, bobber flies a parabola, lands in TIMINGS.castSettleMilliseconds, plop rings
  bite(),                              // bobber pulled under, line brightens once (smooth, no strobe)
  hook(quality),                       // rod jerks up; "perfect" adds a brighter splash
  emptyHook(reason),                   // bobber bobs back up, line goes slack, winds in
  reelIn(),                            // quiet wind-in, no splash
  landFish(catchRecord) -> Promise,    // fish model jumps out at the bobber, arcs onto the bank in TIMINGS.landingMilliseconds, then flops
  pickUpFish() -> Promise,             // fish lifts toward the camera and fades (about 300 ms)
  fishScreenPoint() -> { x, y, isOnScreen } | null,  // CSS px in the container, for the DOM Pick up button
  setFocusTier(tier),                  // more fish shadows and rings in the water as the meter fills ("more fish come")
  showDistantSplash(),                 // party hook: someone else's catch splashes somewhere on the pond
  setReducedMotion(flag), resize(), pause(), resume(), dispose(), isWebGl(), getStats(),
}
```

Copy Destinillion's approach (`js/play/destinillion-journey.js`): `canUseWebGl2()` check, `await import(threeUrl)` in a
`try` with fallback to the still view, `watchMotionPreference()` (prefers-reduced-motion, `html[data-motion="off"]`,
"still"; copy the function, it is not exported), `ResizeObserver` + pixel ratio cap per quality + adaptive render scale,
`webglcontextlost` / `webglcontextrestored` (stop the loop; if not back in 3 s swap to the still view), `disposeObjectTree()`
on dispose, `renderer.dispose()`, and **every Promise settles** even when hidden, lost or disposed. The scene never
decides anything: the session owns all timing and the scene animates to the same `TIMINGS` numbers. The canvas is
`aria-hidden="true"`; everything a player must read is DOM from builder 3.

- Camera: first person on the bank, eye height about 1.7 m, looking slightly down over the water; the rod comes in from the lower right; the bobber lands 8 to 12 m out; the fish lands on the bank 1.5 to 2.5 m in front, slightly left or right at random (now and then behind is not needed).
- Reduced motion: no idle loop (render on change only), water and trees still, the cast is a cut (bobber appears on the water), the fish fades in on the bank instead of the arc and does not flop, ripples are static rings that fade. Same Promise timings so the game feels the same.
- Still view (no WebGL 2, Three.js fails to load, context lost for good): the pond's webp (`imageBase + "pond-<id>.webp"`) as a cover background, a DOM bobber dot with a CSS bob, a ring for the bite and a rarity-coloured fish glyph (inline SVG) for the catch. Classes `fishing-scene`, `fishing-still`, `fishing-still-bobber`, `fishing-still-ring`, `fishing-still-fish` styled in `css/fishing-scene.css`. Same controller API, `isWebGl()` false.
- Quality: low = pixel ratio cap 1, fewer trees and rocks, no water normal wobble; high = cap 2. No shadow maps; fake soft shadows with transparent `CircleGeometry` discs.

### 8.2 `scene-ponds.js`

`buildPond(THREE, pondId, { quality, imageBase, isReducedMotion })` -> `{ group, sky colours, fog, hemisphere settings, sun, bobberArea, bankArea, update(seconds), dispose() }`.
Layout for all three: foreground bank strip (y = 0, z 0 to -2.5), water plane to about z = -45 (custom `ShaderMaterial`
with gentle waves, depth colour, sky-tinted fresnel sheen, ripple rings passed in as uniforms, its own fog mix), a far
shore of rocks and trees, and a **backdrop billboard** far behind using the pond webp (the Bungie screenshot, blurred
by distance and fog) so the look matches the real place. Colours from `art.md`:

| Pond | Sky / fog | Water | Shore and props | Light |
|---|---|---|---|---|
| EDZ Outskirts | overcast `#b8c9d6`, fog near 20 far 140 | dark green-grey `#2f4a48` to `#4d6b63`, sky sheen | mossy grey boulders `#9a9a8c` with moss `#5d7a45`, spruce and pine cones `#2c4430` (instanced), grass `#3f5a3a`, mud `#4a4034`, ruined stone church tower with a rusty red antenna `#8a4a2e`, a rusty pylon far off, a huge pale sphere low in the upper-left sky | hemisphere `#c9d6df` / `#3f5a3a`, soft warm-white sun `#fff1dc` |
| Nessus Cistern | mint haze `#7fe0c0`, lighter `#b8f2dd` at the horizon, fog near 15 far 110 | milky pale-cyan radiolarian fluid `#d8f3ec` to `#9fd8c8`, faint self-glow, slow swirl | floating and stacked moss-topped cubes and slabs `#55705a` / `#6f9a5a`, red-orange Nessus flora `#d9703a` / `#b8452c`, a rusty scrap tower `#7a3b2a`, a waterfall off a slab (scrolling shader plane), a white glowing Vex ring far off | hemisphere `#a8f0d8` / `#55705a`, cool sun |
| Throne World Miasma | green fog `#9bd0a0`, darker sky `#6f8a5a`, fog near 10 far 90 | dark swamp water `#1f2a1c` with a moss sheen `#7c8a2e`, low drifting mist layers (transparent planes) | mossy cliffs `#3a3a2a` / `#7c8a2e`, bare twisted trees (`TubeGeometry` branches `#2a2a20`), pale ghostly Hive spires `#dfe8d2` in the fog, glossy translucent green bubbles `#9fdc7a` near the bank (concept art) | hemisphere `#b5d9a8` / `#3a3a2a`, an orange-gold glow `#e0a040` low on the horizon |

Optional nice touch: a faint beam of light rising from the pond's far end (Shacknews: a beam marks the pond).

### 8.3 `scene-gear.js`

`createGear(THREE, { quality })` -> `{ group, rod, setCharge(progress), playCast(target, milliseconds), setBobber(position), dipBobber(), raiseBobber(), jerk(quality), addRipple(position, strength), addSplash(position, colour), update(seconds, camera), dispose() }`.
Rod: tapered `CylinderGeometry` blank, cork grip, `TorusGeometry` + `CylinderGeometry` reel, guides; a little idle sway.
Line: `Line` from the rod tip to the bobber through a `CatmullRomCurve3` with sag (updated per frame; taut on a bite).
Bobber: red-and-white `SphereGeometry` halves with a small glowing tip (the line "flashes" by brightening once).
Splash: expanding `RingGeometry` ripples that fade + `Points` droplets; fish leaving the water gets a bigger splash.

### 8.4 `fish-models.js`

```js
export const FISH_FAMILIES = ["carp", "koi", "cichlid", "mackerel", "salmon", "jack", "angelfish", "cod", "catfish",
  "trevally", "gar", "haddock", "lobster", "toadfish", "betta", "placoderm", "mothcarp", "hatchetfish"];
export const FISH_RECIPES = { "<fishId>": { family, colours: { back, flank, belly, fin, pattern, eye }, pattern, ... } } // pure data, one per fish id
export function buildFishModel(THREE, fishId, { quality, isSilhouette, hasGlow })
  // -> { group (about 1 unit long along +x, head at +x, belly down), glowColour, flop(seconds), setGlow(strength), dispose() }
```

Build each body as our own lofted `BufferGeometry` (elliptical cross-sections along the length from a per-family
depth/width profile; vertex colours for back-to-belly shading and patterns: bars, spots, patches, lateral line,
mottling). Fins and tails are thin `ExtrudeGeometry` of `Shape`s (or flat `BufferGeometry`, `DoubleSide`), eyes
`SphereGeometry`, barbels and whiskers `TubeGeometry` along `CatmullRomCurve3`. Under about 3000 triangles per fish.
The flop bends the tail half and rolls the body (split the body at about 55% so the back half can swing).
**Rarity glow**: a slightly larger back-face shell with an additive fresnel `ShaderMaterial` in the rarity `glow`
colour, a small `PointLight` while on the bank, and for Legendary and Exotic a soft light pillar (like an engram drop),
faded in once, never flashing. The scene scales the model by weight (`0.55 + 0.6 * weightKilograms / 25` of a metre-ish).

One recipe per fish, shaped after the real namesake:

| Fish | Family | Real namesake and look |
|---|---|---|
| At Least It's a Carp | carp | common carp: deep olive-bronze body, big scales, two barbels |
| Cydonian Cichlid | cichlid | rusty Mars-red cichlid, tall spiny dorsal, faint bars |
| Hadrian Koi | koi | kohaku koi: white with orange-red patches, barbels |
| Minueting Mackerel | mackerel | Atlantic mackerel: torpedo, blue-green back with dark wavy bars, silver belly, finlets |
| Aachen Cichlid | cichlid | Malawi cichlid: electric blue with yellow fins and dark vertical bars |
| Agronatlantic Salmon | salmon | Atlantic salmon: silver, black cross spots, small adipose fin |
| Allegrian Jack | jack | amberjack: silver with a yellow side stripe, forked tail |
| Azimuth Angelfish | angelfish | freshwater angelfish: tall triangle, silver with black bars, long trailing fins |
| Chiron's Carp | carp | mirror carp: golden, a few huge scales |
| Cuboid Cod | cod | Atlantic cod with a slightly boxy head: mottled olive, pale lateral line, chin barbel, three dorsal fins |
| Cup Bearer Catfish | catfish | channel catfish: blue-grey, flat head, long barbels, forked tail |
| Golden Trevallyhoo | trevally | golden trevally: bright yellow with black bars, steep head |
| Gusevian Gar | gar | spotted gar: long olive body, needle snout, dark spots |
| Hardcase Haddock | haddock | haddock: grey, black lateral line, dark thumbprint spot behind the gill |
| Koi Cirrus | koi | showa koi: black, red and white |
| Lamian Lobster | lobster | European lobster: dark blue, big claws, segmented tail, antennae |
| Madrugadan Mackerel | mackerel | Spanish mackerel with gold spots and a dawn-pink sheen |
| Traxian Toad | toadfish | oyster toadfish: squat, wide mouth, fleshy flaps, mottled brown |
| Cod Duello | cod | a bigger cod with crimson fin edges |
| Deafening Whisker | catfish | wels catfish: huge dark body, very long whiskers |
| Drangelfish (Baroque) | angelfish | emperor angelfish: navy with ornate gold "baroque" stripes |
| Galliard Trevally | trevally | giant trevally: dark silver, blunt head |
| Gnawing Hun Gar | gar | alligator gar: broad snout, rows of teeth, Hive-green tint |
| Ignition Toad | toadfish | toadfish with glowing ember-orange spots |
| No Turning Jack | jack | crevalle jack: deep body, black spot on the gill cover |
| Salvager's Salmon | salmon | sockeye in spawning colours: red body, green head, hooked jaw |
| Servant Lobster | lobster | spiny lobster: orange-red, long spiny antennae, no big claws |
| Temptation's Haddock | haddock | haddock with a purple sheen |
| Aeonian Alpha-Betta | betta | Siamese fighting fish: huge flowing fins, iridescent blue and red |
| Kheprian Axehead | hatchetfish | hatchetfish: deep axe-blade keel, mirror-silver with gold |
| Vexing Placoderm | placoderm | Dunkleosteus: armoured head plates in Vex white and bronze, a red glowing eye |
| Whispering Mothcarp | mothcarp | a pale ghostly carp with moth-wing pectoral fins and Hive-green markings |

### 8.5 `fish-thumbnails.js`

```js
export async function createThumbnailRenderer({ threeUrl, width, height })  // default 192 x 120
  // -> { render(fishId, { isSilhouette }) -> Promise<string | null>, dispose() }
```

One small offscreen `WebGLRenderer` (`alpha: true`, transparent clear), a fixed three-quarter camera and simple
lights; each fish is built, rendered, read with `canvas.toDataURL("image/webp")` straight after `render()`, then
disposed. Results are cached in memory per fish and mode. Silhouettes: `scene.overrideMaterial` = flat near-black
`MeshBasicMaterial`, no glow. Without WebGL 2 or if Three.js fails, `render()` resolves `null` and builder 3 shows an
inline SVG fish glyph (dark for a silhouette, rarity-tinted when caught). `dispose()` calls `forceContextLoss()`.
The journal creates it when it opens and disposes it when it closes (the pond scene can be alive at the same time:
two contexts is fine).

---

## 9. Screen and UI (builder 3)

### 9.1 `screen.js`

```js
export async function mountFishing(root, { routeParts })
  // routeParts: what follows "/games/fishing", e.g. [], ["edz"], ["journal"]
  // -> { showRoute(routeParts), destroy(), party }   (party: section 11)
```

`js/games.js` keeps one fishing controller: if one is mounted it calls `showRoute()`, otherwise it mounts
(dynamic `import("./fishing/screen.js")`, with the same loading text and error banner as `openPage`). `closePage()`
destroys it when the address leaves `/games/fishing`. The screen owns one `FishingSession`, one journal, one sound
set, and the scene (created on the first pond visit, kept while the player moves between picker, ponds and journal,
paused while hidden, disposed by `destroy()`). It calls `warmDestinillionAssets(offlineFiles())` when the scene is
first wanted. If `import("./scene.js")` itself fails, it uses a no-op controller (every method resolves at once) and
a plain backdrop, so the game still plays.

### 9.2 Pond picker (`/games/fishing`)

Header "Fishing" with a back link to the gallery, the line "Just for fun: no scores, no leaderboard. Cast a line and
fill your journal.", three pond cards (`pond-<id>.webp`, name, place, "5 of 17 found", gold star per Exotic caught),
an "Open your journal" button and a three-step "How it works" (Hold to cast. When the bobber dips, tap. Tap fast for a
Perfect Catch.).

### 9.3 Pond view (`/games/fishing/<pondId>`, `pond-view.js`)

```js
export function createPondView(element, { session, journal, sounds, getScene, options })
  // -> { setPond(pondId), showPartyCatch(info), showResult(...), destroy() }
```

- Scene container (16:9 on wide screens, about 70vh on phones) with a HUD over it: pond name + "Change pond" menu
  (top left), **Focused Fishing** meter on the left (5 sections, `role="meter"`, `aria-valuemin=0`, `aria-valuemax=5`,
  `aria-valuenow` = tier, label "Focused Fishing"), Journal button and the site's `createSoundToggle()` (top right),
  a status line (centre), and the **main action button** (bottom centre) with an SVG hold ring.
- Main button labels by state: idle "Hold to cast", charging "Keep holding...", casting/waiting "Waiting for a bite",
  bite "Hook it!", landed "Pick up". Visible hint "or hold Space".
- Input: `pointerdown`/`pointerup`/`pointercancel` on the button **and** on the scene container (pointer capture,
  `contextmenu` prevented, `touch-action: none`, `-webkit-touch-callout: none`); `keydown`/`keyup` for Space and Enter
  on the pond view (ignore `event.repeat`, ignore when focus is in a text field or another button, `preventDefault`
  so Space does not scroll or click). Pass `event.timeStamp` as `atTime`. A `click` with no tracked press (`event.detail === 0`
  or no pointerdown seen) calls `session.activate()`, so screen readers and switch users can play. `blur` and
  `visibilitychange` release a held press.
- Hidden tab: `session.reelIn("hidden")` while a line is out, `scene.pause()`, ambience paused; resume on return.
- Live regions: one `role="status"` (polite) for "Line's out. Keep an eye on the bobber.", "Empty Hook. Too early,
  give it a sec.", "Empty Hook. That one got away.", catches ("Perfect Catch! Hadrian Koi, 12.4 kg. New in your
  journal!"); one `aria-live="assertive"` element used only for "Bite! Hook it now!".
- Bite visual: status "BITE!" in the rarity-neutral accent; at `hook` with perfect, "PERFECT CATCH" text (the game's own
  cue) for 1 s. No flashing; a single fade.
- Catch card at `pickup` (bottom left, stays until the next cast): thumbnail, name in the rarity colour, rarity,
  weight, "Large" tag at 18 kg+, "Perfect Catch" tag, "New!" on a first catch, "New heaviest!" and any new badge
  ("You earned EDZ Angler!"). Exotic: a soft gold vignette that fades in once.
- Pick up button: a small DOM button kept over `scene.fishScreenPoint()` (each frame while landed) plus the main button.
- Options: "More time to hook" switch in the pond view's menu -> `session.setHookWindowScale(2)`, saved in
  `destinycorridors.fishing.options`.
- Pond change: `navigate("/games/fishing/<id>")` -> `showRoute` -> `session.setPond()` (resets the meter) +
  `scene.setPond()` + ambience swap.

### 9.4 Journal (`/games/fishing/journal`, `journal-view.js`)

```js
export function createJournalView(element, { journal, threeUrl }) // -> { show(), hide(), destroy() }
```

Tabs All / EDZ / Nessus / Throne World (`role="tablist"`), a progress header (species found x of 32, total catches,
large fish, Perfect Catches), per-pond and per-rarity progress bars, the 9 badges with step progress, and a grid of
cards with a rarity-colour border. Uncaught: silhouette thumbnail and "???"; uncaught Exotics also hide their pond
("Somewhere out there") and appear only on the All tab until caught. Caught: thumbnail, name, rarity, ponds, times
caught, heaviest (with Large tag), first caught date (`toLocaleDateString`), "Named after" (if `namedAfter`), note.
Cards are buttons that open a detail panel with a bigger thumbnail. Thumbnails load lazily (`IntersectionObserver`).
A "Clear journal" link at the bottom asks first ("Start your journal over? This can't be undone.").
If `journal.canSave()` is false, a banner says the journal can't be saved on this device right now.

### 9.5 Gallery card (`js/games.js`)

```
art: /images/games/fishing.webp   badge text: "CHILL"   title: "Fishing"
blurb: "Kick back at a pond in the EDZ, on Nessus or in the Throne World, cast a line and fill your fish journal. Just for fun: no scores, no leaderboard."
buttons: [Go fishing -> /games/fishing] [Journal -> /games/fishing/journal]
```

Same markup classes as `cardHtml()` (`card glass games-card`, `games-art has-art`, ...). Drawn even when the registry
list is empty. Use inline SVG or existing icon names for icons; do not edit `icons.js`.

---

## 10. Sounds (`fishing-sounds.js`, builder 3)

```js
export const SOUND_SLOTS = { cast: 0.7, plop: 0.6, bite: 0.9, hook: 0.8, perfect: 0.9,
  "catch-uncommon": 0.7, "catch-rare": 0.75, "catch-legendary": 0.85, "catch-exotic": 0.9,
  miss: 0.7, land: 0.6, pickup: 0.6, "ambience-edz": 0.35, "ambience-nessus": 0.35, "ambience-throne": 0.35 };
export const DELIVERED_SOUNDS = [];  // slot names whose /sounds/fishing/<slot>.mp3 exists; empty until the owner's clips land
export function createFishingSounds({ enabled, volume, createAudio })
  // -> { play(slotName), playCatch(rarityId), startAmbience(pondId), stopAmbience(), setEnabled(flag), setVolume(value), preload(), dispose() }
```

- Two `createSoundPlayer()` instances from `js/sound.js` with `baseUrl: "/sounds/fishing/"` and the `levels` option
  (section 15, step 0): one for effects (the delivered effect slots), one for ambience whose `createAudio` sets
  `audio.loop = true`. Stopping ambience = `setEnabled(false)` then back to the player's setting. Pond id to slot:
  `edz -> ambience-edz`, `nessus -> ambience-nessus`, `throne-world -> ambience-throne`.
- Only names in `DELIVERED_SOUNDS` are handed to the players, so an undelivered slot makes no request at all.
- Settings: `game_sound` / `game_volume` through `createSoundToggle({ onChange })` and `onSettingsChange` (copy
  destinillion.js's pattern); unlock and preload on the first press. Anything a sound tells you is also on screen.
- Event mapping: `cast` -> cast; `line-out` -> plop; `bite` -> bite; `hook` -> hook (+ perfect when perfect);
  `land` -> land + catch-<rarity>; `pickup` -> pickup; `empty` -> miss; ambience while a pond is shown and sound is on.
- `sounds/fishing/CREDITS.md`: the 15 expected file names and that they will be clipped from the owner's YouTube
  kit (`assets-inbox/youtube-kit-fishing`); no stand-ins from Roblox or meme clips.

---

## 11. Party hook points for later (no networking now)

The later "fish together" layer sits on the co-op party system being built elsewhere. Today we only leave seams:

- `mountFishing()` returns `party = { getPondId(), onPondChange(handler) -> unsubscribe, onLocalCatch(handler) -> unsubscribe,
  showPartyCatch({ playerName, fishId, weightKilograms, isPerfect }), useFocusMeter(meter) }`.
  - `onLocalCatch` handlers get `{ catchRecord, journalResult }` at every `catch`.
  - `showPartyCatch` shows a pop-up in the feed stack (top right: "Augy caught a Galliard Trevally! Legendary, 19.2 kg")
    and calls `scene.showDistantSplash()`; it never touches this player's journal.
  - `useFocusMeter(meter)` calls `session.setFocusMeter(meter)` and re-binds the HUD meter. A shared meter has the same
    interface as `createFocusMeter()`: its `recordCatch` sends to the host instead of adding locally, the host adds
    and broadcasts, guests call `setValue()`.
- `party-wire.js` (pure, tested now):

```js
export const PARTY_MESSAGE_KINDS = { catch: "fishing-catch", focus: "fishing-focus", pond: "fishing-pond" };
export function catchMessage(catchRecord, playerName) // -> { kind, pond, fish, kilograms, perfect, name }
export function readCatchMessage(data)                // -> { pondId, fishId, rarity, weightKilograms, isLarge, isPerfect, playerName } | null
export function focusMessage(pondId, value)           // -> { kind, pond, value }
export function readFocusMessage(data)                // -> { pondId, value } | null
export function pondMessage(pondId)                   // -> { kind, pond }
export function readPondMessage(data)                 // -> { pondId } | null
```

  Readers reject anything that is not a plain object, an unknown kind, pond or fish, a fish not found in that pond,
  a weight outside 1 to 25 or not on 0.1 steps, a non-boolean perfect, or a name longer than 24 characters (trimmed).
  These wire keys are a contract once shipped: never rename them.
- Later work (not now): a `js/fishing/party.js` that uses `onPartyMessage` / `sendToParty` from `js/party.js`, a lobby
  entry "Go fishing together" that sends everyone to the same pond, host-owned shared meter per pond.

---

## 12. Art (builder 3 copies, builder 2 and 3 use)

From `/home/user/destiny-nostalgia-fishing/art/` into `main-site/images/fishing/` as webp (`convert in.jpg -resize
WxH^ -gravity center -extent WxH -quality 70 out.webp`; ImageMagick here writes webp):

| Output | Source | Size | Used by |
|---|---|---|---|
| `pond-edz.webp` | `bungie_pgcr_edz_patrol.jpg` | 960x540, under 80 KB | picker card, scene backdrop, still view |
| `pond-nessus.webp` | `bungie_pgcr_nessus_patrol.jpg` | 960x540, under 80 KB | same |
| `pond-throne-world.webp` | `bungie_pgcr_throneworld_freeroam.jpg` | 960x540, under 80 KB | same |
| `emote-fishing.webp` | `bungie_icon_fishing_emote.jpg` | 96x96 | screen header, catch card corner |
| `ghost-angler.webp` | `bungie_ghost_angler_shell.jpg` (crop to the shell) | 320x320 | journal header |
| `journal-deep.webp` | `bungie_season21_background.png` | 720x405 | journal background |
| `../games/fishing.webp` | `destinypedia_season_of_the_deep_artwork.jpg` | 960x540, under 40 KB | gallery card + link preview (the lead may swap in a screenshot of our pond later) |

Plus `images/fishing/CREDITS.md` with each file's source URL from `art.md` and "Bungie, Inc. All rights reserved; used
in a non-commercial fan project". Fish are never pictures: they are always our own Three.js models.

---

## 13. Tests (`scripts/test-fishing.mjs`, builder 1)

`node scripts/test-fishing.mjs`, plain `node:assert`, no packages, prints `fishing: ok`.

1. **Data vs fish.json**: 32 fish; names, `recordHash`, rarity match fish.json; ponds from `location` ("Any" = all,
   Kheprian = all); every pond has 4/8/5/2; the three per-pond Rare/Legendary/Exotic lists equal FISHING.md section 3;
   `namedAfter` rules; ids unique and URL-safe.
2. **Odds**: every tier 0 to 5, both qualities sum to 10000; Perfect has more Legendary+Exotic than normal at every
   tier; each tier adds exactly +100/+30/-130; 200,000 seeded rolls land within 0.5 percentage points of the table
   (seeded random from `randomSource()` in `js/engine/seed.js`, divided by 2^32); `rollFish` only returns that pond and
   rarity and reaches every such fish.
3. **Weights**: always 1.0 to 25.0 with one decimal; Perfect mean > normal mean; `isLargeWeight(17.9)` false,
   `(18)` true. **Bite delay**: always 4000 to 14000, and the extremes are reached (min below 4500, max above 13500).
4. **Hook judging**: 0 and 449 perfect, 450 and 1199 normal, 1200 empty; scale 2: 899 perfect, 900 normal, 2399 normal, 2400 empty.
5. **State machine** with a fake clock (`now`, `setTimeout`, `clearTimeout`, `advance(ms)`): release at 599 ms cancels;
   holding to 600 casts without release; `line-out` at +1000; `bite` exactly at the rolled delay; perfect/normal/late
   paths; early press in casting and in waiting gives `empty` "early"; `land` 800 ms after `hook`; auto pickup at 5000;
   a press while landed picks up and does not start a charge; `activate()` in each state; `reelIn` is silent (no
   `empty`); `setPond` resets the meter and rejects an unknown pond; `destroy()` leaves no pending timers; the event
   order of a full cast; `caughtAt` comes from `wallClock`; a forced Legendary raises the meter.
6. **Focus meter**: gains, tiers, cap, reset, `setValue` clamping, `onChange`.
7. **Journal** with a fake storage: record, reload and compare; counts, heaviest, first date kept; `isFirst`,
   `isNewHeaviest`, `newBadges`; pond and rarity progress; every badge's goal and steps; corrupt JSON keeps the
   `.broken` copy and starts fresh; a throwing `setItem` keeps it in memory with `canSave()` false; unknown fish ignored.
8. **Party wire**: round trips; every rejection listed in section 11.
9. **Static checks** over `main-site/js/fishing/*.js`: every `THREE.Name` used is in the export list of
   `main-site/vendor/three/README.md`; no `?.`, no `??`, no brace-less arrow (`=>` followed by anything but `{`);
   `FISH_RECIPES` has exactly the 32 fish ids, each with a family from `FISH_FAMILIES`; `SOUND_SLOTS` is exactly the
   15 slot names, every `DELIVERED_SOUNDS` name has its mp3 in `main-site/sounds/fishing/` and every mp3 there is listed;
   `getGame("fishing")` is undefined and no registry game uses the id `fishing`.
10. **Site wiring** (run with `--with-site`; the lead makes it pass and may then make it the default): sw.js `PRECACHE`
    lists every `js/fishing/*.js`, both fishing CSS files, every `images/fishing/*.webp`, `images/games/fishing.webp`
    and every delivered fishing mp3.

Builders 2 and 3 check their work in a real browser with the harness (section 14); those scripts stay in the scratch folder.

---

## 14. Local harness

- Postgres 16 (user pgtest, port 55432) is up; start it if down:
  `su pgtest -c "/usr/lib/postgresql/16/bin/pg_ctl -D /home/pgtest/data -o '-p 55432 -k /home/pgtest' -l /home/pgtest/log.txt start"`.
  Fishing makes no API calls, so any existing database works (`wd_bare`); do not change it.
- The app server is copied to `/tmp/claude-0/s/883262768916/scratchpad/fishbuild/app-server.mjs` (with
  `fake-postgrest.mjs`) and already points at `/home/user/fishing-wt/main-site`:
  `cd /tmp/claude-0/s/883262768916/scratchpad/fishbuild && node app-server.mjs wd_bare <port>`.
- Ports: builder 2 uses 4741-4745, builder 3 4746-4750, the lead 4751-4759 (4740 was the planner's). Stop only your own server (keep its pid).
- Playwright: `NODE_PATH=/opt/node-tools/node_modules node script.cjs`; launch Chromium with
  `args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]` for WebGL 2 (checked: works
  here, and `toDataURL("image/webp")` works). `probe-webgl.cjs` in the fishbuild folder is a working example.
- Builder 2 can test the scene before the screen exists: open `/games`, then in `page.evaluate` import
  `/js/fishing/scene.js`, append a sized div and call `createPondScene()` and the controller methods; screenshot each pond.
- Each builder also tests: reduced motion (`page.emulateMedia({ reducedMotion: "reduce" })`), no WebGL (launch without
  the GL flags plus `--disable-gpu --disable-webgl`, or stub `getContext`), a 375x667 phone viewport, and keyboard-only play.

---

## 15. The lead (integrator)

0. **Before the builders start**: port the `levels` option into `main-site/js/sound.js` (and its test lines in
   `scripts/test-sound.mjs`) exactly as on the raid-games branch, so the fishing players can name their own sounds
   (without it they stay silent, nothing breaks). Do not add fishing names to `SOUND_LEVELS`.
1. `sw.js`: add to `PRECACHE` the 15 `js/fishing/*.js` files, `css/fishing.css`, `css/fishing-scene.css`, every
   `images/fishing/*.webp`, `images/games/fishing.webp` (and later each delivered `sounds/fishing/*.mp3`); the Three.js
   build is already on `JOURNEY_FILES`. Bump `VERSION` once, at the end.
2. `README.md`, `main-site/README.md`, `scripts/README.md` (the new test line); optionally a fishing line in
   `js/home.js`'s games band.
3. Run `node scripts/test-fishing.mjs --with-site`, `node scripts/test-engine.mjs`, `node scripts/test-sound.mjs`, and a
   Playwright pass over gallery -> picker -> each pond -> a catch -> journal, offline reload, reduced motion, no WebGL.
4. When the owner's clips land: drop `<slot>.mp3` into `main-site/sounds/fishing/`, add the name to `DELIVERED_SOUNDS`,
   add the precache line, update `CREDITS.md`.

---

## 16. Builder briefs (exactly three, no overlapping files)

**Builder 1: logic + journal + tests.** Files: `js/fishing/fish-data.js`, `rules.js`, `focus-meter.js`,
`session.js`, `journal.js`, `party-wire.js`, `scripts/test-fishing.mjs`. Sections 3 to 7, 11 (wire), 13. Deliver
`fish-data.js` and `rules.js` first. No DOM at import time; `session.js` may touch `performance`/`window` only inside
the default clock, created lazily.

**Builder 2: scenes + rod/bobber/water + fish models + thumbnails.** Files: `js/fishing/scene.js`,
`scene-ponds.js`, `scene-gear.js`, `fish-models.js`, `fish-thumbnails.js`, `css/fishing-scene.css`. Section 8. Only
the 57 vendored Three.js names. Use the art files named in section 12 (builder 3 creates them; until then any 960x540
placeholder in the scratch folder, never committed). Screenshots of all three ponds, a cast, a bite, a landed fish of
each rarity, and the 32 thumbnails (a contact sheet) go to the scratch folder for the lead.

**Builder 3: screen/UI + gallery card + routing + sounds + CSS + art.** Files: `js/fishing/screen.js`,
`pond-view.js`, `journal-view.js`, `fishing-sounds.js`, `css/fishing.css`, edits to `js/games.js` and `api/page.js`,
`images/fishing/*`, `images/games/fishing.webp`, `sounds/fishing/CREDITS.md`. Sections 1, 9, 10, 11 (controller
seams), 12. Until builder 2's scene lands, use the no-op scene fallback from 9.1. Leave every existing game, card,
route and file not listed here exactly as it is.
