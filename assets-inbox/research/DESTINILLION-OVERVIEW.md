# Destinillion finish shot: why it freezes, and the fix plan

The owner's report: at the end of a Destinillion run the camera tries to zoom
out over all the planets, lags, freezes on the last planet, then skips to the
score page without the overview ever showing. They want the shot to work
(the game waits for it) or a button on the score page that shows the overview
again. We are doing both.

This note covers diagnosis only. No source files were changed.

## How it was measured

- Worktree `dn-overview` (origin/main). App server
  `/tmp/claude-0/s/883262768916/scratchpad/dnoverview/app-server.mjs` (a copy
  of the wording harness pointed at this worktree), database `wd_012`, port
  4780.
- Driver: `/tmp/claude-0/s/883262768916/scratchpad/dnoverview/measure.cjs`
  (Playwright, headless Chromium, ANGLE on SwiftShader). It plays one
  online Unlimited run with right answers, then records the finish shot:
  - rAF deltas
  - long tasks and long animation frames
  - every `renderer.render` (time, crane progress, draw calls, programs,
    textures)
  - every WebGL `compileShader`/`linkProgram`/`getProgram*`/`texImage2D`/
    `texSubImage2D`
  - an optional CPU profile

  The scene's closure is exposed by rewriting the served module in the test
  browser only (`page.route`). Prototype fixes are served the same way
  (`patch-*.cjs`). Results and screenshots are in `.../dnoverview/out/`.
- Viewports:
  - 1280x800 at DPR 1. Headless reports 4 cores, so quality is "low".
  - 1280x800 with 8 cores spoofed, so quality is "medium".
  - 390x844 at DPR 3, touch, 8 cores spoofed. Quality is "medium", the same
    as a real phone (coarse pointer).
- Caveat: other teams kept the machine's load average at about 10 on 4
  cores, so absolute times vary from run to run, by up to 3x at
  1280/medium. The pattern below showed up in every run.

## Measurements: current code

Crane frames are drawn frames with progress under 1. The crane is 900 ms and
the whole shot is 1600 ms.

| Run | Quality / DPR | Longest frame in the shot | Crane frames drawn | Progress of first two frames | Biggest skip | Shot over (ms after showFinish) | Score page |
|---|---|---|---|---|---|---|---|
| before-1280 | low / 1 | 117 ms | 49 | 0.02 then 0.13 | 0.11 | 1621 | 2121 |
| before-390 | medium / 3 | 283 ms | 30 | 0.05 then 0.31 | 0.26 | 1682 | 2200 |
| before-1280m | medium / 1 | **1150 ms** | **2** | **0.13 then 0.90** | **0.77** | 1796 | 2580 |

before-1280m reproduces the owner's report exactly. One frame from the start
of the crane is drawn, the screen freezes for about 0.9 s, one frame at 90 %
appears, and 0.8 s later the score page replaces everything. A real phone
falls between the 390 and 1280m rows.

Other facts from the same runs:

- **Draw calls and triangles.** 57 draw calls and 26k to 54k triangles in
  the overview, so the frame itself is not heavy. After the first frame,
  overview frames take 17 to 33 ms at 390/medium.
- **Shaders.** The overlay adds two new programs: the tube
  `MeshBasicMaterial` and the dot `SpriteMaterial`. Both compile
  synchronously inside the first crane frame (the program count goes from 22
  to 24). The sync link check (`getProgramInfoLog`) costs 10 to 25 ms on the
  main thread. `KHR_parallel_shader_compile` is not supported on SwiftShader,
  so `compileAsync` is synchronous there.
- **Textures.** Only one upload happens during the shot: the 128x128 glow
  dot canvas, which takes 0.2 ms. No planet map uploads during the finish,
  because resident bodies uploaded theirs when they were built (`build()`
  calls `initTexture`). So textures not being loaded is **not** a cause.
- **CPU profile of the stall** (390, `prof-390`). In the 300 ms after the
  first crane frame, JS took 48 ms. That includes `render` at 36 ms, of
  which 22 ms was `getProgramInfoLog`. The other **256 ms is native
  "(program)" time**: the main thread is blocked outside JS. The long
  animation frame for that frame lasts only 60 ms. The rest is a long task
  with no script in it, waiting on the GPU process and compositor.
- **The stall belongs to the first overview frame, not to the finale's page
  changes.** Prototype `delay` starts the shot 1500 ms after
  `showFinish()`. With it, the page changes (card, message, "No more
  prompts") cause no stall. The 279 to 300 ms stall then lands exactly on
  the first overview frame.
- **Timed parts of the first overview frame** (`attrib`, `gl.finish()` after
  each step):

  | Step | 390/medium | 1280/medium | 1280/low |
  |---|---|---|---|
  | Overlay programs compile | 23 ms | 4 ms | 14 ms |
  | Bodies in overview mode, first draw | 2 ms | 12 ms | 3 ms |
  | First draw with the overlay | 25 ms | 34 ms | 136 ms |
  | Stall in the frame after those warm draws | 600 ms | 1860 ms | 369 ms |

  The stall still comes, so the cost is in the GPU process and compositor
  after the WebGL calls return. It cannot be taken away by compiling alone.
  It can only be moved to a moment where it doesn't show.
- **Resident bodies at the end:** sun, saturn, leviathan, nessus and
  neptune. In another run only sun, neptune and kuiper. That is 3 to 5 of
  the 19 world bodies. Earth, Moon, Venus, Mercury, Mars, Jupiter and the
  rest were released long before.

Screenshots of the crane pinned at 0 %, 50 % and 100 % (crane clock held by
the test):

- `out/pin-before-1280-pin-{0,50,100}.png`
- `out/pin-before-390-pin-{0,50,100}.png`
- `out/pin-before-390-strip.png` (crop of the three)

They show:

- **0 %:** a huge grey band crosses the screen. It is the faint
  whole-route tube. It is sized for the far overview and drawn at opacity
  0.18 from the first frame.
- **100 %:** the route lines and glow dots, the Sun, and **one planet**
  (Neptune). No Earth, Moon, Venus, Mars, Jupiter or Saturn.
- **390 at 100 %:** the end of the route (ship marker and Neptune) sits
  under the distance meter on the right edge.

## Causes (file:line)

All lines are in `main-site/js/play/destinillion-journey.js` unless noted.

1. **The crane runs on wall-clock time from the moment it is asked for, not
   from the first frame drawn.**
   - At 1582, `startTime: performance.now()` is set inside `showFinish()`,
     before any overview frame exists.
   - At 1604, `updateFinish` computes `elapsed = frameTime - startTime`.
   - The first overview frame stalls (cause 2), so when the next frame
     arrives, progress has already jumped from 0.05 to 0.31 at 390, or from
     0.13 to 0.90 at 1280/medium.
   - Nothing limits how far one frame may move the crane. This is the
     "freezes, then skips".
2. **The first overview frame is very slow (117 ms to over 1 s on
   SwiftShader).** It is the first draw of a very different view:
   - the camera pulls back, `camera.far` grows (1631) and the whole sky is in
     view
   - `bodies.setOverview(true)` (1571; 2979 to 2981) turns off draw-distance
     culling (2965 to 2972)
   - two new overlay programs compile synchronously, plus a new tube geometry
     of 400x6 segments and the leg tubes (3942 to 3958)

   About 25 to 35 ms is main-thread JS and shader linking. The rest is
   GPU-process and compositor time that blocks the next frame.
3. **The shot is too short to see, and it ends on a timer whether or not it
   was drawn.**
   - The constants at 63 and 64 give a 900 ms crane and a 700 ms hold.
   - At 1590 to 1594 the fallback timer ends the shot 1850 ms after the call,
     even if no frame was drawn.
   - In `destinillion.js` 2554 to 2558, the game waits for
     `settleWithin(showFinish, 3000)` plus 500 ms (`FINALE_HOLD_MILLISECONDS`,
     117), then calls `callbacks.done()`.
   - The score page replaces the screen and `scene.dispose()` runs
     (`destinillion.js` 2873).
   - Today the 3000 ms cap is not what cuts the shot (it ends at 1.6 to 1.8 s
     on its own), but any longer shot would hit it.
4. **The overview only has the bodies that happen to be resident.**
   - `wantedKeys()` (2743) keeps bodies within 400 behind and 1200 ahead of
     the ship (`RESIDENT_BEHIND`/`RESIDENT_AHEAD`, 78 and 79).
   - `request()` releases the rest (2938) during the run.
   - In overview mode, `request()` and `update()` only widen what is drawn to
     entries that still exist (2919 to 2925, 2955 to 2972). Nothing builds the
     released planets back.
   - This is the "only shows the last planet".
5. **Overlay details that make it look broken.**
   - `finishOverlay.show()` (3992) fades legs and dots with the crane but not
     the faint tube, which stays at 0.18 (3944). That is the grey band at 0 %.
   - The fit (3926 to 3935, 0.55 margins of the full canvas) ignores the
     distance meter and the cards drawn over the canvas, so on a phone the end
     of the route sits under the meter.

Ruled out:

- **Textures not loaded.** No map uploads in the shot.
- **Draw-call count.** 57 to 70 calls; the frames after the first are fast.
- **The finale's DOM changes.** The `delay` prototype shows no stall there.

## What fixing it would cost: options measured

- **Build every real body for the overview: rejected.**
  - Prefetching all 18 bodies took **11.8 s**, with long tasks of 1.1 s,
    3.1 s, 2.3 s and 4.2 s (procedural bodies and fields).
  - The scene then had 111 draw calls and 351k triangles (from 54k).
  - Overview frames took 100 to 180 ms.
- **Cheap stand-ins: chosen.** One sphere per missing body (shared
  `SphereGeometry(1, 24, 16)`, `MeshStandardMaterial`, the planet's map drawn
  to a 256x128 canvas, or a flat colour for bodies with no map). Prototype
  measured at 390/medium:
  - 16 stand-ins built in 417 ms, including image decode with sequential
    awaits
  - compile and upload took 251 ms (one 229 ms long task)
  - frames afterwards were back to 17 to 33 ms, with 70 draw calls
  - about 1.2 MB of GPU memory for the maps

  Only classes in the cut-down Three.js build can be used (vendor/three
  README: no `MeshLambertMaterial`).
- **Warm draw, then start the clock on a fresh frame, then cap each frame's
  step:** prototype `patch-warm.cjs`.
  - It draws the overview once and the start view again in the same task,
    waits two rAFs, and starts the crane at that rAF's time.
  - Each frame may advance the shot by at most 50 ms.

  | | before-390 | warm-390 |
  |---|---|---|
  | Hold on the last view before the crane | none | 388 ms (the stall happens here, while nothing moves) |
  | Crane frames | 30, with a 0.05 to 0.31 jump | **21, even steps of 0.05 to 0.06** |
  | Longest frame inside the crane | 283 ms | 67 ms |
  | Shot settled | 1682 ms | 2152 ms |

  At 1280/medium (17 even crane frames) the 50 ms step cap stretched the
  shot to 6.9 s, because every frame there took 100 to 300 ms. So the cap
  needs to be about 100 ms, with a wall-clock ceiling.

## The planned fix

Most of the change goes in `destinillion-journey.js`. `destinillion.js` only
changes the finale wait and the summary.

1. **Stand-ins for the overview** (new, in `createBodies` or beside
   `buildFinishOverlay`).
   - Build one per world body that isn't resident.
   - Build them during the run in idle time: one per `requestIdleCallback`,
     after `prefetchRouteMaps` has the maps in cache. Keep them hidden.
   - At the finish, show a stand-in only where the real body is not built.
   - Clamp them to a minimum size on screen like `clampToPixels` (8 to
     10 px), so each planet is findable.
   - Free them in `dispose()`.
2. **Warm the overlay early.**
   - Build the overlay with `finishOverlay.build()` when the last flight
     lands, or at the latest at the top of `showFinish`.
   - `renderer.compileAsync(finishOverlay.group, camera, scene)` and
     `renderer.initTexture(dotTexture)` while the player reads the last
     reveal.
3. **Ready hold, then crane.**
   - `showFinish` does one hidden warm draw of the overview (overview camera,
     then the current view again, in one task), then waits for two animation
     frames.
   - The wait is capped at about 1500 ms, so a broken GPU still moves on.
   - Then it starts the crane at that rAF's timestamp. The stall falls on a
     still "Journey's end" view instead of inside the move.
4. **Frame-step clock.**
   - `finish.shotTime += Math.min(frameDelta, 100)` replaces
     `frameTime - startTime` (1604).
   - A slow frame slows the shot; it never skips it.
   - A wall-clock ceiling (for example 6 s from the crane's start) jumps to
     the end.
   - The fallback timer (1590 to 1594) uses that ceiling instead of
     1600 + 250.
5. **Long enough to see, with a skip.**
   - Crane about 1800 ms (63) and hold about 2000 ms (64).
   - Skip by tapping or clicking the scene, by Enter, Space or Escape, or
     with a visible "Skip to my results" button that is focusable and
     announced. It calls a new `scene.skipFinish()`, which ends the shot with
     `endFinish()`.
   - The scene exposes its upper bound (for example
     `scene.finishLimitMilliseconds()`). `destinillion.js` 2554 waits
     `settleWithin(showFinish, limit + 1000)` instead of 3000. Hard bound:
     about 1.5 + 6 + 1 s.
6. **Overlay polish.**
   - Fade the faint whole-route tube with progress, so there is no grey band
     at 0 %.
   - Inset the overview fit for the meter (right) and the two cards.
7. **Unchanged:**
   - Reduced motion keeps the fade cut (`fadeCut`), with stand-ins shown.
   - A hidden tab, pause or lost context still settles at once (`settleNow`).
   - The still view keeps its no-op `showFinish`.

Check after: the same driver at 390x844 and 1280x800. Pass when:

- every crane frame is drawn, with no progress jump over about 0.1
- no frame inside the crane is over 100 ms at 390/medium
- the overview shows every planet up to the end of the run
- screenshots at 0, 50 and 100 % show no grey band and the route end clear
  of the meter

## The score page button ("See the whole route")

By the time the score page shows, the run's scene is disposed
(`destinillion.js` 2873, `renderer.forceContextLoss()` in `dispose()`).
Keeping it alive under the score page would keep a WebGL context and its
memory running, so the button **reuses the module and code path, not the
instance**:

- **Markup.** `summaryHtml` (`destinillion.js` 3063) gets a
  `<button class="btn btn-outline" type="button" data-dn-overview>` reading
  "See the whole route", next to the route bar or in the share row (3166),
  plus a native `<dialog>`:
  - a heading, "Your whole route"
  - a "Close" button
  - the scene box, `role="img"`, with a label such as "Map of your route from
    the Tower to Saturn's rings in 7 flights"
  - a short text list of the legs: tier name and distance per flight, so
    colour is never the only cue
- **Opening.** `bindSummary` (3404) opens it with `showModal()`, which gives
  focus inside, a background that can't be reached, and Escape to close.
  Then:
  1. `import("./destinillion-journey.js")`, which is already cached.
  2. `createJourneyScene(box, { startDistance: finalDistance, reducedMotion, overviewOnly: true })`.
     The new `overviewOnly` option builds no full bodies: only the Sun and
     the stand-ins. It is fast and light.
  3. `scene.showOverview(legs, finalDistance)`, a new method. It builds the
     overlay from the legs it is given instead of `state.flightLog`, and runs
     the same ready-hold and crane, or a cut with reduced motion.
- **Leg data.** The legs come from the run's reveals, exactly as `routeHtml`
  (3001) builds the route bar: `{ fromDistance, toDistance, tier }`, bonus
  as "bonus". The scene maps tier to colour itself, using the `TIERS` colour
  blended toward white, as at 1439. So it works for Daily, Unlimited, a
  resumed run or a replay, and shows no prompts or answers. That makes it
  safe before the Daily reset.
- **Closing.** Close, Escape, or `bindSummary`'s `destroy()` calls
  `scene.dispose()`. That cancels the frame loop and timers, frees GPU
  memory, calls `forceContextLoss()` and removes the canvas. Focus goes back
  to the button. No WebGL is left running.
- **No WebGL2.** If `scene.isWebGl()` is false (the still view), dispose it
  and say so in the dialog ("Your browser can't draw the 3D map, but the
  route bar above shows every flight").

## Notes for whoever implements

- `destinillion.js` is being edited on other branches too. Keep that diff to:
  - the finale wait (2554)
  - one button and dialog in `summaryHtml`
  - its handler in `bindSummary`
- The distance unit (million km or AU) is being added elsewhere. The dialog
  label and leg list should use the shared distance formatter.
- Bump `main-site/sw.js` VERSION when this ships (lead's step).
- To restart the app server:

  ```sh
  cd /tmp/claude-0/s/883262768916/scratchpad/dnoverview && node app-server.mjs wd_012 4780
  ```

  Run the driver with:

  ```sh
  NODE_PATH=/opt/node-tools/node_modules CORES=8 node measure.cjs 390 844 <label> [warm|delay|attrib]
  ```

  Optional switches:
  - `PIN=1` pins the crane at 0, 50 and 100 % and takes screenshots
  - `PROFILE=1` records a CPU profile
  - `FULL=1 SHOTS=1` builds every body
  - `STANDINS=1` with `PIN=1` runs the stand-in prototype
