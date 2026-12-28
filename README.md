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
pnpm smoke      # Playwright in Chromium: layout, contrast, install block, short screens, against dist/ (build first)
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
| `astro build` | content that breaks the schema, missing captures, phone captures or loop files |
| `scripts/check-boundaries.mjs` | a component reading the content store; a raw `--oaf-ref-*` token or raw colour outside `tokens.css` (components, `src/apple`, pages, styles, `src/scene`); `src/scene` importing Astro |
| `scripts/check-copy.mjs` | em-dashes and emojis anywhere; services, sales and marketing words in `src/content` |
| `scripts/check-links.mjs` | internal links, assets, fonts and `#anchors` in `dist/` that are missing or outside the base path (external links are listed, not fetched) |
| `tests/layout.spec.ts` | phone 390x844 and desktop 1440x900, light and dark: no sideways scroll, and in every chapter nothing past the screen edges, no text cut by its box, no text over the picture or diagram, no overlapping or cut diagram nodes, phone pictures fill their frames; console errors and requests to other origins; picture files of the other theme never load, phones load only the phone windows and desktops the desktop files of Describe, Agent and Change; the hero card at first paint (opacity 1, no transform, no animation); diagrams top to bottom on phones and left to right on desktops, every edge animating source to target with its arrowhead on the target side; Workflow sub-labels; reduced motion (`?motion=reduce` and the system setting): no running animation, everything shown, arrowheads drawn; the theme switch (menu on phones, icon on desktops): from the system the first tap goes to the opposite of the device scheme, then the device scheme, then back to the system, on light and dark devices; the choice stored and kept after a reload, system clears it and follows the device live, the name follows the device, `?theme=` still wins, the accessible name says the state, 44 px in every state with no layout change, focus ring, no flash at first paint, pictures follow; targets 44 px or more except the inline link in a note; chapter links land each heading under the bar and mark it; no JavaScript shows every chapter and picture; own JS within 2944 B (ADR 0006, update 2026-12-28); phone windows at the screen density; the menu closes on Escape and a click outside; the 404 page |
| `tests/shade.spec.ts` | the section shade on phone 390x844 and desktop 1440x900: one layer, none on the hero (also while the page loads); it follows the scroll, one chapter shaded at a time, edge to edge on the current chapter; it travels with a transform transition only and the bar paints over it (hit test with the shade taking hits); a chapter that grows, above or as the current one, and a deep link (`#own`, `#workflow`) with web fonts 2 s late leave it on the current chapter; reduced motion (`?motion=reduce` and the system setting) jumps with no transition and keeps it shown; no shade in print; no JavaScript, no shade |
| `tests/contrast.spec.ts` | light and dark: the accent is the oaf-ui ink blue (eyebrows, Install, key diagram node, focus ring); on the hero card (phone and desktop) heading, lead, fine print, button text and links at 4.5:1, button shapes and focus rings at 3:1; on the page heading, body, notes, eyebrows, links, diagram sub-labels, key node text and Install text at 4.5:1, the key node ring and the focus ring at 3:1 |
| `tests/install.spec.ts` | the install block in light/dark x 360, 390, 1024, 1280, 1920 px x motion/reduced: Copy never covers a command line, no sideways scroll, the focus ring of Copy is not clipped, the clone URL wraps only after a `/`; Copy puts the commands on the clipboard, one per line |
| `tests/short.spec.ts` | short screens (844x390, 932x430, 667x375, light/dark): the hero heading is on the first screen under the bar, no sideways scroll, and each chapter's heading lands under the bar from its `#anchor` |
| `tests/phone-webkit.spec.ts` | iPhone 12 in WebKit: loads without errors; in every chapter, light and dark, nothing scrolls sideways, is cut or overlaps; the hero card at first paint; blocks enter once and end visible in place; if the page script fails, the safety net shows every block within 4 s; the Chapters menu reaches every chapter with taps, closes on a tap outside and on Escape; Back and Forward; Copy and the theme switch in the menu answer a tap (light, dark, system); targets 44 px or more; phone windows at DPR 3 are the large files |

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
src/scene/                       stage schema and presets (content data the layout keeps but does not play)
src/apple/Page.astro             page shell: head script, bar (name, chapters, theme, Install, menu), footer, page script
src/apple/Chapter.astro          one chapter: name, heading, body, then its picture, diagram or install block
src/apple/Flow.astro             diagrams in HTML from the chapter's `diagram` data (FlowItems.astro, flow.ts)
src/apple/Shot.astro             one picture: the phone window, or from 1100 px the desktop window
src/apple/crops.ts               which capture each chapter shows and the window of it (boxes in %)
src/apple/cropfiles.ts           cuts the phone windows out of the phone captures at build time
src/pages/media/crop/[file].ts   writes those windows as WebP files under media/crop/
src/apple/apple.css              the layout and its motion
src/pages/[...path].astro        one route for every page in every locale
src/pages/404.astro              not-found page on the same shell
src/styles/tokens.css            design tokens, three layers
docs/adr/                        decisions (0006: the current layout; 0005: the retired stage)
.github/workflows/pages.yml      build and deploy to GitHub Pages
.github/workflows/tests.yml      checks and Playwright (Chromium, WebKit) on pull requests
```

Rules (enforced by the checks where possible):

1. Chapters never read content themselves; the route passes typed props and the body.
2. Page order is a list in content. Reorder, add or remove a section by editing the page YAML.
3. No copy in components: every visible string comes from content or `ui.yaml`.
4. A chapter, its diagram or a locale is content; which capture a chapter shows, and its window,
   is one line in `src/apple/crops.ts`.
5. Components only read semantic and component tokens.

## Edit the page

- Change copy: edit the scene file in `src/content/sections/en/home/` (caption title in `title:`,
  caption text in the body, chapter name in `chapter:`).
- Reorder or remove a chapter: edit `sections:` in `src/content/pages/en/home.yaml`. The chapter
  links in the bar and the menu follow the page order.
- Add a chapter: add a file and list its id in the page YAML. No code, unless it shows a capture
  (one line in `src/apple/crops.ts`).

## Layout: chapters, pictures, diagrams

One page for phone and desktop. A quiet bar (name, chapter links from 1100 px, theme icon (light, dark or system),
Install; below 1100 px a menu with the chapters and the theme switch), then each chapter as text on
the page (chapter name, heading, body) followed by one thing to look at: a window of a real
capture, a diagram drawn in HTML, or the install block. Natural scroll, nothing tied to the scroll
position.

- **Pictures.** `src/apple/crops.ts` names the capture of each chapter and two windows of it, boxes
  `[left, top, right, bottom]` in % of the capture: `narrow` for the phone capture (shown below
  1100 px, and at every width when `wide` is null) and `wide` for the desktop capture. The phone
  window is cut at build time into two WebP files (the capture's pixels and two thirds of them);
  the browser picks one with `srcset`. Each theme has its own file and only the one for the theme
  loads.
- **Diagrams.** A chapter's `diagram:` (nodes, groups, a note) becomes HTML: a column on phones, a
  row from 1100 px. Every edge is a band of dashes that moves source to target with an arrowhead
  on the target side; with reduced motion the dashes stop and the arrowheads stay.
- **Install commands.** `commands:` (a list, one command each) and `commandsNote:`. Long commands
  wrap at spaces and after a `/` only; the copied text is exactly the command.
- **Motion.** A block rises in once when it enters (IntersectionObserver), diagrams build in
  data-flow order, loops run only while their chapter is on screen. The hero card is never
  animated. Reduced motion (system setting or `?motion=reduce`): no animation. Without JavaScript,
  or if the page script fails, everything shows (a safety net after 2.5 s).
- **Stage data.** Chapter files still carry `stage:` and `still:` from the earlier cinematic
  layout; the schema validates them and the build checks their capture ids and loop files, but this
  layout does not play them.

## Swap a capture or a video

| Change | What you touch |
|---|---|
| Same capture, new picture | Replace `src/assets/media/<name>.light.png` and `.dark.png` (and `-mobile-` files) with files of the same name. No text edit. Then check the chapter's windows in `src/apple/crops.ts` against the new picture. Sizes: wide captures 2880 x 1800 (1440 x 900 at DPR 2); phone captures 1170 px wide (390 CSS px at DPR 3), usually 2532 tall (844), taller when the window needs it (Runs: 3600). Desktop windows use two WebP widths (2160 and 2880, never wider than the source); phone windows are cut at build time. |
| Different capture | Add `src/content/captures/en/<id>.yaml` (`light`, `dark`, `narrowLight`/`narrowDark`, `alt`) and point the chapter's line in `src/apple/crops.ts` at the id. A chapter picture needs the phone files (the build fails without them). |
| Video slot or loop | The stage data keeps `video:` on shots (and the build still checks that loop files in `public/media/` exist), but this layout plays no video: no slot mark, no loop. See `docs/adr/0002-video-self-hosted.md`. |

## Add a locale

1. Add it to `i18n.config.mjs`, e.g. `export const locales = ['en', 'es'];`.
2. Copy `src/content/{pages,sections,captures,site,ui}/en/` to `.../es/` and translate (headings,
   chapter names, diagram labels, alt text). In `pages/es/home.yaml` the section ids start with `es/`.
   Translated captures go in `src/assets/media/` under new names.
3. Build. The schema lists anything missing; the route fails if a page points at another locale's
   section. English stays at the base path (`/oaf-landing/`), Spanish lands at `/oaf-landing/es/`.
   No component changes.

## Change the look (tokens.css)

`src/styles/tokens.css` holds the look: three layers (`--oaf-ref-*` raw values, semantic, component).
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
