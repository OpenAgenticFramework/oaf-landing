# oaf-landing

The landing page of [OpenAgenticFramework](https://github.com/OpenAgenticFramework/OpenAgenticFramework),
published at <https://openagenticframework.github.io/oaf-landing/>. It tells, in one scrolling
story, what OpenAgenticFramework does: describe a job in plain words, build agents and workflows,
pick any model, including ones you run locally, read every step of a run, and install it.

A static site built with Astro: no server code, no analytics, no cookies, no requests to other
sites. Content lives in files; layout lives in components; the two never mix.

## Run it

Node 22.23.4 or later and pnpm 9.15.9 (`npx pnpm@9.15.9` works if pnpm is not installed).

```sh
pnpm install
pnpm dev        # http://localhost:4321/oaf-landing/ with hot reload
pnpm build      # writes dist/: plain files for any static host
```

The site is built for the base path `/oaf-landing/` (`site.config.mjs`). To build or preview it at
the root of a server, set `LANDING_BASE`:

```sh
LANDING_BASE=/ pnpm build
```

Astro telemetry is turned off in every script (`ASTRO_TELEMETRY_DISABLED=1`).

## Checks

```sh
pnpm checks     # astro check, boundaries, copy rules, build, internal links
pnpm smoke      # Playwright in Chromium: smoke, repaint at rest, install block, nav, captures, polish, against dist/ (build first)
pnpm smoke:webkit  # the same specs in desktop WebKit, plus the phone spec as an iPhone 12
```

Playwright projects: `chromium` and `webkit-desktop` run every spec but the phone one;
`webkit` (Playwright's iPhone 12: touch, DPR 3, mobile Safari user agent) runs only
`tests/phone-webkit.spec.ts`. A test that needs Chromium-only tooling (the DevTools protocol,
clipboard permissions) or that WebKit on Linux cannot measure skips itself on WebKit, with the
reason in the test. Playwright's WebKit is not iOS Safari: no touch scrolling, no collapsing
toolbar, no GPU.

| Check | Catches |
|---|---|
| `astro check` | type and schema mismatches |
| `astro build` | content that breaks the schema, missing scenes, captures or loop files |
| `scripts/check-boundaries.mjs` | a component reading the content store; a raw `--oaf-ref-*` token or raw colour outside `tokens.css`; `src/scene` importing Astro |
| `scripts/check-copy.mjs` | em-dashes and emojis anywhere; services, sales and marketing words in `src/content` |
| `scripts/check-links.mjs` | internal links, assets, fonts and `#anchors` in `dist/` that are missing or outside the base path (external links are listed, not fetched) |
| `tests/smoke.spec.ts` | each page x light/dark x three paths (cinematic, fallback, reduced motion); console errors; requests to other origins; own JS under 2.5 KB; the other theme's captures not downloaded; no "Step N"; captions readable at each scene; diagram dashes run in cinematic and fallback and stop in reduced motion; phone chapter name and menu; theme button; chapter scrubber |
| `tests/repaint.spec.ts` | cinematic path at 1280 and 390 px x light/dark, and the fallback path at 1280 light and 390 dark: after a scroll stops, no compositor layer repaints for a second (at the opening frame, diagrams, and captures with flow edges); stage and diagram loops must run on transform and opacity only |
| `tests/install.spec.ts` | the install block in light/dark x 360, 390, 1024, 1280, 1920 px x cinematic/reduced: Copy never covers a command line, no sideways scroll, the focus ring of Copy is not clipped, the clone URL wraps only after a `/`; Copy puts the commands on the clipboard, one per line |
| `tests/short.spec.ts` | short screens (844x390, 932x430, 667x375, light/dark, cinematic): the whole opening plate is on screen under the header at load, and halfway through each pinned scene the plate heading is below the header |
| `tests/header.spec.ts` | below 1200 px the header shows the current chapter and the Chapters menu (768, 844x390, 1024, 1199 px), at 1200 px and up no chapter name in the scrubber is cut short; on phones and touch screens (360, 390, 768 px) header controls, the open Chapters menu, hero and install links, Copy and footer links are 44 px or more |
| `tests/hero.spec.ts` | the hero card on the theme green (the header Install button's background) in light and dark x phone 390x844 and desktop 1440x900 x cinematic and static path: heading, lead, fine print, links and button text at 4.5:1 or more on their background, the primary button and the secondary border at 3:1 on the green, the secondary an outline, and the keyboard focus ring of each card link visible at 3:1 on the green |
| `tests/nav.spec.ts` | chapter links (header and phone menu): each href is its scene's `#anchor` under the base path; click, scroll both ways, back/forward and load with each `#hash` mark the scene on screen once the scroll is at rest (cinematic, fallback, reduced motion), and a hash load does not play the chapters before it; Back jumps at once even with the pointer on a link, Forward right after it lands its scene, and links still scroll smoothly after a history step; the active link is the marker with text at 4.5:1 or more in light and dark; no link borders; the focus ring shows and is not clipped |
| `tests/captures.spec.ts` | capture files per screen: phones at DPR 3 get at least 2.5 device px per CSS px of a phone capture and DPR 2 phones the 780 px file; a 2560 px screen gets the 2880 px wide file and a 1280 px screen at DPR 1 the 2160 px one; one file per capture and theme, and a phone never downloads the wide file of a capture that has a phone file |
| `tests/polish.spec.ts` | no video slot mark (dashed tag, play sign, "Video slot" text) in the build or on screen in any path; no font preload (Firefox leaves it unused on a reload); touch screens at 1200x800, 1280x800 and 1366x1024 get the compact header with every target 44 px or more, a mouse at 1280x800 keeps the full scrubber; Tab from the opening to a link far down lands at once, also with the pointer resting on a chapter link; a click on a chapter link still scrolls smoothly, also right after Tab |
| `tests/phone-webkit.spec.ts` | iPhone 12 in WebKit: loads without errors, no sideways scroll at any scene; the Chapters menu reaches every scene (tap) with its plate heading on screen under the header and its still below it; Back and Forward; Copy and the theme button answer a tap; static path at 390x664 and 390x844: the hero heading is on the first screen, no still under the header at load, and in every scene the caption plate does not overlap its still or insets, no capture is cropped by its frame, no diagram leaves its plate and nothing runs into the next section |
| `tests/stage-fit.spec.ts` | camera zooms keep at least 0.88 source px per device px at 2560x1440 and at DPR 2.6 (768x1024, 844x390), 0.75 at 1440x900 DPR 2, unless the capture file itself is too small, and each of these measures at least one shot and a push-in; the closest zoom reaches the floor (1.15 at 3840x2160, 2560x1440 DPR 1.5 and 1440x900 DPR 1.75; 1.3 at 1440x900 DPR 2) while a scene planned at zoom 1 stays at 1; on screens taller than 16:10 (768x1024, 820x1180, 1024x1366) the screen frame has the captures' 16:10 shape, and at 1280, 1920 and 390 px it fills the viewport; in the hero pose the tilted screen keeps a margin to both edges at 1280, 1440, 1920, 2560 and 3840 px; on short screens (844x390, 932x430, light/dark) the Why run it and Yours diagrams sit between the header and the caption plate and node text stays inside its box; on tall screens (768x1024, 820x1180, 1366x1024) the Vault edge in Why run it meets the shrunk screen; at 2560x1440 the device layer does not repaint at rest at Install after a scroll from Yours, also when the page reads layout right after the scroll (Chromium trace: no tile `RasterTask` on the device layer and no `Paint` of it, with a forced repaint as a positive control) |

The tests serve `dist/` with `scripts/serve-dist.mjs` (a small foreground static server that
serves the site under its base path, like the real host). Build and test with the same
`LANDING_BASE`. Environment variables:

| Variable | Default | Use |
|---|---|---|
| `LANDING_BASE` | `/oaf-landing/` | base path for the build, the server and the tests |
| `LANDING_PORT` | `5294` | port of the test server (bound to 127.0.0.1) |
| `PLAYWRIGHT_BROWSERS_PATH` | Playwright's own | where Playwright finds its browsers |

`@playwright/test` is pinned (see `package.json`); install its browsers with
`pnpm exec playwright install chromium webkit` (WebKit needs its system libraries:
`--with-deps`, or run the tests in the official Playwright image of the same version). On a busy
machine, keep the run small: `pnpm smoke` already uses one browser and two workers.

`.github/workflows/tests.yml` runs `pnpm checks` and every Playwright project on each pull
request to `main`, in the official Playwright image of the pinned version (by digest), with two
workers and only `contents: read`.

## Publish

`.github/workflows/pages.yml` builds the site and deploys it with GitHub Pages on every push to
`main` (and by hand from the Actions tab). In the repository settings, Pages > Source must be
"GitHub Actions". The workflow pins every action to a commit SHA and asks only for
`contents: read`, `pages: write` and `id-token: write`.

## Where things live

```text
site.config.mjs                  public address and base path (LANDING_BASE overrides the base)
i18n.config.mjs                  locale list (single source)
astro.config.mjs                 static output, site and base, i18n routing (English unprefixed)
src/content.config.ts            the content contract: collections and schemas
src/content/
  pages/<locale>/<page>.yaml     title, description, ordered list of scenes
  sections/<locale>/<page>/      one Markdown file per scene: chapter, caption, stage, still + body copy
  captures/<locale>/<id>.yaml    one product capture: light, dark, phone files, alt text
  site/<locale>/site.yaml        name, address shown in the screen bar, install button, footer links
  ui/<locale>/ui.yaml            interface strings (skip link, chapters, theme button, Copy...)
src/assets/media/                capture files, <name>.light.png / <name>.dark.png (+ -mobile-), sizes in "Swap a capture"
public/fonts/                    Atkinson Hyperlegible Next and Mono, with their OFL licences
public/media/                    video loops (none yet)
src/scene/                       stage schema, presets and planner (pure TypeScript, no Astro)
src/components/stage/            the persistent stage: screen, rigs, shots, rings, flow, diagrams
src/components/sections/         Scene.astro: one scene's still and caption plate
src/components/ui/               CodeBlock, Still, Diagram, Scrubber, Button, ThemeToggle
src/components/registry.ts       section kind -> component (the only place that knows them all)
src/layouts/Base.astro           head, path switch, header with chapter scrubber, footer
src/pages/[...path].astro        one route for every page in every locale; plans the stage
src/styles/tokens.css            design tokens, three layers (look A)
src/styles/base.css              reset, type, focus, buttons
src/styles/stage.css             the stage (cinematic path)
src/styles/story.css             header, scrubber, scenes, caption plates, stills, code block, footer
docs/adr/                        decisions (0005: the stage structure)
.github/workflows/pages.yml      build and deploy to GitHub Pages
.github/workflows/tests.yml      checks and Playwright (Chromium, WebKit) on pull requests
```

Rules (enforced by the checks where possible):

1. Sections never read content themselves; the route passes typed props and the body.
2. Page order is a list in content. Reorder, add or remove a section by editing the page YAML.
3. No copy in components: every visible string comes from content or `ui.yaml`.
4. A scene, a camera move, a chapter or a locale is content. Keyframes are generated from it at
   build time (`src/scene/stage.ts`); nothing is written per scene in CSS or components.
5. Components only read semantic and component tokens.

## Edit the page

- Change copy: edit the scene file in `src/content/sections/en/home/` (caption title in `title:`,
  caption text in the body, chapter name in `chapter:`).
- Reorder or remove a scene: edit `sections:` in `src/content/pages/en/home.yaml`. The chapter
  scrubber follows the page order.
- Add a scene: add a file and list its id in the page YAML. No code.

## Scenes: stage, camera, chapters

One stage stays on screen for the whole page: the product screen. Every scene drives it with its
own scroll timeline. Positions (`at`) are in viewport heights of scroll inside the scene: `0` is
the scene's top at the top of the screen, `length` is the scene's height. Negative values start
the move while the previous scene is ending (a dissolve).

```yaml
kind: scene
anchor: describe            # URL #anchor and the chapter link
chapter: Describe           # name in the chapter scrubber
length: 1.8                 # scroll length in viewport heights (0.8 to 4)
title: Say what you need in plain words.     # caption plate heading
stage:
  screen:                   # optional: move the whole screen (poses in src/scene/presets.ts)
    - { at: 0.2, pose: full }
    - { at: 0.8, pose: node-center }           # full | hero | node-center | node-left | away
  shots:                    # captures shown on the screen, in order; overlaps dissolve
    - capture: assistant-describe              # id of a file in src/content/captures/en/
      camera:                                  # the camera: where it looks, when
        - { at: -0.6, focus: full, hidden: true }
        - { at: 0.4, focus: sentence }         # push in on a named focus box
        - { at: 0.95, focus: how-to-start }    # pan to another
        - { at: 1.5, focus: how-to-start, hidden: true }
      focus:                                   # boxes in % of the capture: [left, top, right, bottom, zoom?]
        sentence: [29, 16, 71, 39]
      focusNarrow:                             # the same names, for the phone capture
        sentence: [2, 19, 98, 42]
      rings:                                   # labelled highlight with optional dimming
        - { label: 'One sentence', box: [29.3, 28.7, 70.7, 36.2], on: 0.42, off: 0.85, dim: true }
      video: { tag: 'Video slot: muted 16:9 loop, this capture is its poster' }   # dev-only mark
still:                      # the fallback and reduced-motion frame: same capture, static rings
  capture: assistant-describe
  rings: [[29.3, 28.7, 70.7, 36.2]]
```

- **Camera.** A focus box is framed into the free area above the caption plate (presets in
  `src/scene/presets.ts`, one for wide screens and two for phones). A fifth number in a box forces
  the zoom. `full` is always defined (the whole capture). `clamp: false` lets the camera leave the
  capture's edges.
- **Flow.** `flow` draws data moving along a capture's own edges: an SVG `viewBox`, `paths`, and
  `steps` (boxes that light up in order). Dashes always run in the data direction.
- **Diagrams.** `stage.diagram` places nodes (`node`, `group`, `tag`, `note`) and edges (`dir`:
  r, u, d) on the stage, each appearing at its own `at`. The screen joins the diagram by moving to
  a `node-*` pose. The still diagram for the fallback paths is `diagram:` (a chain of nodes).
- **Chapters.** Each scene is one chapter; the scrubber shows them in page order, sized by
  `length`. The phone header shows the current chapter name and a Chapters menu.
- **Install commands.** `commands:` (a list, one command each) and `commandsNote:`. Long commands
  wrap at spaces and after a `/` only; the copied text is exactly the command.
- **Captions.** A scene's caption plate arrives as the scene comes in and holds until the scene
  ends (timing in `src/scene/presets.ts`).

Three paths, all complete:

| Path | When | What you see |
|---|---|---|
| Cinematic | scroll-driven animations and `timeline-scope` supported, motion allowed | one stage, camera moves, dissolves, captions per scene |
| Fallback | no support, or `?scenes=off` | each scene a full-bleed still with its caption plate; diagrams animate |
| Reduced motion | `prefers-reduced-motion`, or `?motion=reduce` | the fallback layout, no movement; arrowheads and chevrons show direction |

## Swap a capture or a video

| Change | What you touch |
|---|---|
| Same capture, new picture | Replace `src/assets/media/<name>.light.png` and `.dark.png` (and `-mobile-` files) with files of the same name. No text edit. Then check the scene's focus boxes, rings and flow paths against the new picture. Sizes: wide captures 2880 x 1800 (1440 x 900 at DPR 2), phone captures 1170 x 2532 (390 x 844 at DPR 3). The build makes two WebP widths of each (wide 2160 and 2880, phone 780 and 1170, never wider than the source); `StageStyles.astro` picks one per screen. |
| Different capture | Add `src/content/captures/en/<id>.yaml` (`light`, `dark`, optional `narrowLight`/`narrowDark`, `alt`) and point `capture:` at the id. |
| Phone capture | Add `narrowLight`/`narrowDark` to the capture file and `focusNarrow` (same names) to the shot; rings take `boxNarrow`. Without them, phones show the wide capture. A still with `cropNarrow` keeps a crop of the wide capture on phones even when a phone capture exists. |
| Video slot | `video: { tag: '...' }` on a shot (and `video: true` on the still): marks where a loop will go. `pnpm dev` shows the tag and a play sign; the build shows the capture as a plain still, so visitors never see a placeholder. The capture is the loop's poster. |
| Video loop | Put the files in `public/media/` (lower-case names, `.mp4` H.264 or `.webm`, muted, a few seconds, under 2 MB, the same frame as the poster capture so rings line up), then give the shot `video: { loop: { light: <name>.light.mp4, dark: <name>.dark.mp4 } }`. The build fails if a file is missing. |

How a loop plays: in the cinematic path the loops of the scene on screen play (the file of the
current theme) and every other loop pauses; the scene's caption plate gets a Pause button.
Fallback and reduced motion show the poster capture only, and phone captures keep their still.
See `docs/adr/0002-video-self-hosted.md` and `docs/adr/0005-stage-structure.md`.

## Add a locale

1. Add it to `i18n.config.mjs`, e.g. `export const locales = ['en', 'es'];`.
2. Copy `src/content/{pages,sections,captures,site,ui}/en/` to `.../es/` and translate (captions,
   chapter names, ring labels, alt text). In `pages/es/home.yaml` the section ids start with `es/`.
   Translated captures go in `src/assets/media/` under new names.
3. Build. The schema lists anything missing; the route fails if a page points at another locale's
   section. English stays at the base path (`/oaf-landing/`), Spanish lands at `/oaf-landing/es/`.
   No component changes.

## Change the look (tokens.css)

`src/styles/tokens.css` is look A: three layers (`--oaf-ref-*` raw values, semantic, component).
To change the look, edit that one file:

1. Keep every semantic (`--oaf-color-*`, `--oaf-text-*`, `--oaf-space-*`, `--oaf-motion-*` ...) and
   component (`--oaf-frame-*`, `--oaf-diagram-*`, `--oaf-scene-*`, `--oaf-stage-*`, `--oaf-code-*`
   ...) name; add names freely.
2. Colours use `light-dark()`; the theme sets `color-scheme` (light on `[data-theme='light']`, dark
   on `[data-theme='dark']`, the system preference otherwise).
3. Motion durations go to `0ms` under `prefers-reduced-motion: reduce`.
4. Fonts are self-hosted in `public/fonts/` with an `@font-face` in `tokens.css`.
5. Run the checks: `check-boundaries` fails if anything outside `tokens.css` reads a raw
   `--oaf-ref-*` token or a raw colour.

## License

Apache License 2.0, see `LICENSE`. The fonts in `public/fonts/` are under the SIL Open Font
License 1.1 (licence files alongside them).
