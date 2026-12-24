# 0005. Structure A "Stage": one persistent screen, camera from content

Date: 2026-12-22. Status: accepted. Amends 0004.

## Context

User decision (2026-12-22): of three structural alternatives for the landing, structure A
"Stage" (a mockup kept outside this repository) is the one to build. In A the
product UI is the stage: one full-viewport screen stays on screen for the whole story, the camera
moves over it (push-ins, pans, dissolves between captures), the screen shrinks into the node it
is in the "Why run it" and "Yours" diagrams and tilts away at the end. Copy arrives as caption
plates; chapter names run along the top as a scrubber. The scaffold's per-section sticky media
(0004) cannot do this: the screen has to live outside the sections and be driven by all of them.

## Decision

- **One stage, many timelines.** `components/stage/Stage.astro` renders one fixed stage per page.
  Each scene section owns a named view timeline (`--sc-<anchor>`, over its `cover` range) and
  `timeline-scope` on `body` lets the stage read every one of them. Each part of the stage (a
  capture, a ring, a flow step, a diagram node, the caption plate) is animated by the timeline of
  the scene it belongs to and rests outside it.
- **Content drives everything.** A scene file (`content/sections/<locale>/<page>/*.md`) carries
  its chapter name, scroll length, caption copy and a `stage` block: screen poses over scroll,
  shots (captures with camera stops, named focus boxes, rings with labels, data-flow overlays,
  video slots or loops) and an optional stage diagram. Captures are their own collection
  (`content/captures/<locale>/<id>.yaml`: light, dark, optional phone files, alt text). The
  schema is `src/scene/schema.ts`.
- **Generated at build time.** `src/scene/stage.ts` (pure TypeScript, no Astro) turns the scenes
  into `@keyframes` and class names: camera transforms from focus boxes (framing presets in
  `src/scene/presets.ts`), ring and flow timing, diagram geometry, caption plate timing, screen
  rigs. Nothing is written per scene in components or CSS.
- **Positions in viewport heights.** A stop's `at` is scroll inside the scene in viewport heights
  (0 = the scene's top at the top of the screen). It maps to `(at + 1) / (length + 1)` of the
  cover range. Authors read and tune a scene without code.
- **Screen rigs.** Each scene that moves the screen gets one nested wrapper (`rig-<anchor>`) with
  its own keyframes, identity outside its window, so the moves compose. Poses are named presets
  (`full`, `hero`, `node-center`, `node-left`, `away`), wide and narrow.
- **Sharp zooms.** Each shot is laid out at its largest zoom (`--K`, generated) and scaled down by
  the camera, because the browser rasterises a scroll-animated layer at its layout size; a shot
  laid out at 1x and scaled up shows soft captures and unreadable ring tabs on phones.
- **Three complete paths.** Cinematic: class `cine`, set by the head script when
  `animation-timeline: view()` and `timeline-scope` are supported, motion is allowed and
  `?scenes=off` is absent. Fallback: no stage; each scene is a full-bleed still (its capture with
  static focus rings, insets, flow edges) with the caption plate over it; diagrams are static
  flows with moving dashes. Reduced motion (`prefers-reduced-motion` or `?motion=reduce`, class
  `rm`): the fallback layout with no camera, pinning, scaling or fades; dashes stop, arrowheads and
  mid-edge chevrons keep the direction visible. Until a loop exists, a video slot is a plain still
  in the build; `pnpm dev` marks it with a play sign and a tag.
- **No JS for motion, no WebGL.** Own JS: the head switch, chapter tracking (IntersectionObserver)
  with the phone chapter name and the fallback progress line, the theme button, the Copy button.
  Budget 2.5 KB (user decision, 2026-12-23); a page with a video loop adds the loop script.
- **Install block.** A header bar holds the Copy button above the code, so the button can never
  cover a command; each command is a line that wraps with a hanging indent, at spaces and after
  slashes only (a `<wbr>` after each run of `/`, added at build time; the copied text is
  unchanged). A part too wide for the block scrolls inside the block. `tests/install.spec.ts`
  checks it at five widths (360 to 1920 px), two themes, two motion paths, and that every wrapped
  line of the clone URL ends in `/`.

## Consequences

- Body copy is one caption per scene. A caption holds until its scene ends (user decision,
  2026-12-23): it rides up with the end of its scene and fades in the last quarter viewport, as
  the next caption arrives below it.
- Every capture of the current theme is downloaded on first view (background images on one
  stage, about 0.6 MB WebP on desktop); the other theme's files are not. Accepted for now (user
  decision, 2026-12-23); lazy loading per scene would need a small script or a later CSS feature.
  Since 2026-12-23 each capture has two widths and a screen downloads one (`StageStyles.astro`):
  about 0.58 MB of captures at 1280 px, 0.8 MB on screens 1600 px and wider or dense screens
  (2880 px files, for the camera zooms), 0.53 MB on a DPR 3 phone (1170 px phone files).
- The page carries about 84 KB of generated CSS inline (110 keyframes; 6 KB gzip).
- Focus boxes and flow paths are tied to a capture's layout: a new capture means checking them
  (README, "Swap a capture").
- The still diagrams of the fallback paths use the chain diagram of 0004 (`Diagram.astro`), not
  the stage geometry; both come from the same scene file.
- `timeline-scope` is newly baseline (2026); browsers without it get the fallback path, which is
  complete. Only Chromium is tested here.

## Update, 2026-12-23

User decisions on the open questions:

- **Theme button: two states.** Light and dark; the page starts in the system preference and the
  button names the theme it switches to ("Dark theme" while the page is light). A click stores
  the choice. Replaces the three-state toggle (system, light, dark).
- **Video loops play on the stage.** A shot's `video` takes either a `tag` (a slot, as today) or a
  `loop` (`light` and `dark` files in `public/media/`; the shot's capture is the poster). In the
  cinematic path the loops of the scene on screen play, muted, and every other loop pauses; a
  Pause button in the caption plate stops them (WCAG 2.2.2). Fallback and reduced motion show the
  poster only. Phone captures keep their still (loops are recorded wide). The loop script is
  inline and ships only on pages with a loop. No loop files exist yet, so this path has not run
  with a real clip.
- **Published under a base path.** The site is served at
  `https://openagenticframework.github.io/oaf-landing/`. `site.config.mjs` holds `site` and the
  base (`/oaf-landing/`, `LANDING_BASE` overrides it); every link, asset, font and loop path goes
  through it, and `check-links` fails on a path outside the base.


## Update, 2026-12-23: no repaint at rest

Report from the live site: the edge of the screen frame in the first scene blinked and sometimes
disappeared; some arrows flickered while scrolling. Measured in Chromium: at rest, 180 to 790
paint events per second and the screen layer (which also painted the frame edge and shadow)
repainted on every frame. Cause: two infinite loops animated paint properties, not transform or
opacity, and kept running while hidden: `stroke-dashoffset` on the flow overlay dashes (inside the
screen) and `background-position` on the stage diagram edges.

- **Stage loops run on transform and opacity only.** Flow overlay dashes are four dashed strokes
  per edge, one step apart; only their opacity changes, in order, so the dashes move from source
  to target (`FlowSvg.astro`). Stage diagram edges move a dash strip by `transform` inside the edge.
  The arrowhead sits on a separate stroke and never blinks.
- **The frame is its own element.** Edge, shadow and screen colour live on `.frame`, a sibling of
  `.screen` (which only clips the shots), inside one flat `.device` wrapper, so nothing that moves
  can invalidate the frame.
- **Hidden stills keep still.** In the cinematic path the stills are for screen readers only;
  their loops are stopped.
- `tests/repaint.spec.ts` fails when any compositor layer repaints for a second at rest.

## Update, 2026-12-24: the stage fits the screen

Findings from the test lead's report (F8, F9, F10, F12):

- **Zoom cap.** A camera push-in may not blow a capture past its source pixels: every generated
  zoom is `min(zoom, --cap)`, where `--cap` is the capture file's width over the screen's width and
  resolution (stepped media queries) at 0.95 source px per device px. The framing formula is the
  same, written in CSS so it follows the cap; each shot is laid out at its capped largest zoom.
  Screens of DPR 2 or more keep a smallest cap of 1.3: the strict cap left almost no push-in at
  1440 x 900 (about 1.09), while a 1.3 zoom there still has 1.5 source px per CSS px. Measured: 0.92 to
  0.93 source px per device px at 2560 x 1440, 0.91 to 0.92 at DPR 2.6 (768 x 1024, 844 x 390), 0.77
  at 1440 x 900 DPR 2 (0.56 to 0.80 before). Same files downloaded; the page grows about 32 KB of
  inline CSS (1.5 KB gzip). Constants in `src/scene/presets.ts` (`sharpness`).
- **Screen shape on tall screens.** On screens taller than 16:10 and wider than phones (portrait
  tablets, 4:3) the device keeps the captures' 16:10 shape, centred where the full-screen device
  was centred, so the poses still land in their diagram nodes. The camera moves shots in the
  device's container units (`cqw`, `cqh`), so it frames inside the device. Elsewhere the device is
  the viewport, as before. A screen shrunk into a node keeps its centre but is shorter there, so
  diagram parts drawn under it (`below: true` in the scene, e.g. the Vault edge in Why run it)
  move up by the difference (`tallDevice` in presets) and still meet its bottom edge.
- **Diagrams on short screens.** On screens 761 px and wider and 30rem tall or less (landscape
  phones such as 844 x 390 and 932 x 430; narrower ones, e.g. 667 x 375 or 740 x 360, still get the
  phone stage and are not covered by this change) both stage
  diagrams and the screen poses inside them are scaled by 0.8 about the screen centre and moved
  under the header (`shortDiagram` in presets), every wide pose carries the same transform prefix
  so rig keyframes still interpolate; nodes grow to fit their text, with phone type sizes.
- **Frame shadow.** The shadow is on `.frame::before`, not on `.frame` (same pixels: an outer
  shadow paints only outside its box). With it on the frame, the first main-thread update after a
  long scroll (up to about 2 s after it stops; any script or pointer move) re-recorded the device
  layer once at rest at Install, in about one run in five. Moved, 0 in 20. Why the move removes it
  is inferred, not traced to the line in Chromium.
- **Perspective on wide screens.** The perspective is 1700 px up to 1440 px wide and 118.05vw above
  (`--oaf-stage-perspective`), so the tilted poses keep their shape on wider screens. With a fixed
  1700 px the hero pose ran past the right edge from between 1512 and 1680 px wide (1920: 35 px,
  2560: 153 px, 3840: 641 px); now it keeps 13 to 37 px of margin up to 3840 px. Screens up to
  1440 px are unchanged.
- **Zoom floor on dense screens: 1.3.** Compared at 1280 x 800, 1440 x 900 and 1512 x 982 at DPR 2
  (describe and change): 1.25, 1.3, 1.4 and 1.5 give 0.80, 0.77, 0.71 and 0.67 source px per device
  px at 1440 x 900. 1.3 keeps a clear push-in and is sharper than 1.4; at 1.5 text is visibly soft.
  1.25 gains little sharpness over 1.3 and weakens the push-in.
- `tests/stage-fit.spec.ts` covers these.
