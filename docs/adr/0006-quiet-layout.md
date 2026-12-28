# 0006. One quiet layout for phone and desktop; the stage is retired

Date: 2026-12-26. Status: accepted. Supersedes the page structure of 0004 and 0005 (their content
contract stays).

## Context

The cinematic stage (0005) ran on scroll-driven animations with one named view timeline per
scene. On iPhone it was slow enough that touch WebKit got a static path instead, then a short
enter motion. The user reviewed a single layout designed with Apple's Human Interface Guidelines
for both phone and desktop and chose it (2026-12-26), with the theme switch kept and the accent
changed to the oaf-ui ink blue.

## Decision

- **One layout, no paths.** `src/apple/` renders every page: a quiet bar, each chapter as text on
  the page followed by one picture, diagram or install block. There is no cinematic, fallback or
  touch-WebKit path; the head script only sets the theme, reduced motion and a class that lets
  blocks enter once when JavaScript and IntersectionObserver exist.
- **Motion is time-based.** Entrances and diagram loops start from IntersectionObserver; nothing is
  linked to the scroll position. Loops run only while their chapter is on screen. The hero card is
  never animated. Reduced motion stops everything; diagram arrowheads keep the direction.
- **Pictures are windows cut at build time.** `src/apple/crops.ts` holds the window of each
  chapter's capture; phone windows are cut from the phone captures into WebP files at build time,
  so phones load and decode only what they show.
- **Diagrams are HTML.** A chapter's `diagram` data becomes nodes and edges that reflow: a column
  on phones, a row from 1100 px. Edges move source to target.
- **Content stays.** Chapter files keep their `stage` and `still` data and the schema still
  validates it; this layout does not read it. Removed code: the stage components, the scene
  planner (`src/scene/stage.ts`), the section, still, diagram, scrubber, button and theme toggle
  components, the base layout and its styles.

## Consequences

- The page is lighter (no stage, fewer and smaller images) and the same on every browser.
- The camera moves, rings, flow overlays and video slots of 0005 are not shown. Bringing a stage
  back would mean a new layout reading the kept stage data.

## Update, 2026-12-27

User decision: the theme switch has three states again, light, dark and system, in the order and
words of the product's menu (Light, Dark, Follow the system). This replaces the two-state switch
of 0005 (update 2026-12-23).

- Default and "system" set no `data-theme` and keep no stored choice: the page follows the device
  live through `prefers-color-scheme`. "Light" and "dark" set `data-theme` and store the choice
  (`oaf-theme`). `?theme=light|dark` still wins over the stored choice and is not stored.
- One button cycles the three states, in the bar on desktops and as a row in the Chapters menu
  on phones. The menu order and words are those of the product (Light, Dark, Follow the system);
  the tap order starts from what the visitor sees: from the system the first tap goes to the
  opposite of the device scheme (a visible change), the second to the device scheme, the third back
  to the system (the only step with no visible change). A stored choice that equals the device
  scheme goes to the system, one that differs goes to the device scheme. Its icon and word show the
  current state; its accessible name says the state and what activating it does ("Theme: Dark.
  Switch to Light" on a light device), and follows the device if it changes. Target 44 px or more,
  the global focus ring, no layout change between states (icons and words switch by CSS on the
  attribute the head script sets before first paint).
- The switch itself is a user decision over Apple HIG: `dark-mode.md` says "Avoid offering an
  app-specific appearance setting." It stays, and with it the follow-the-system state, which keeps
  the HIG default reachable. This is the one override of the HIG named in this update.

## Update, 2026-12-28

User decision: a subtle shade tells the chapters apart and moves with the reading. Of the two
mockups (full-width band, inset rounded panel) the user chose the full-width band.

- One layer in `main`, behind the content, in `--oaf-color-bg-subtle` with a hairline (fg at 12%)
  at its top and bottom edges. It covers the whole box of the chapter that holds the middle of the
  screen (the chapter the bar marks as current), so only one chapter is shaded at a time. None on
  the hero. The bar paints over it.
- It is placed by the existing chapter observer; nothing is linked to the scroll position. On a
  change it travels to the next chapter in 0.5 s with a transform transition only; at rest it has
  no transform. Reduced motion: it jumps and stays shown. No JavaScript: no shade.
- Increased contrast raises the hairline to fg at 35%. Diagram group plates and the terminal get a
  hairline so they stay visible on the shade (same or close gray).
- The band and its hairlines are an exception to "no full-width rules" in the header of
  `src/apple/apple.css`, which now names it.
- The travel is a user decision over Apple HIG: `motion.md` says "In apps, generally avoid adding
  motion to UI interactions that occur frequently." The user asked that the shade move, not blink;
  it is short, carries no meaning of its own and follows "Make motion optional" (reduced motion
  jumps). This is the one override of the HIG named in this update.
- A chapter that changes size after the band was placed (web fonts that arrive late, text zoom)
  moves the chapters under it. A ResizeObserver on the chapters puts the band back on the current
  chapter at once, with no travel. Not in print.
- Own JS budget: 2944 B, up from 2816 B (user decision, 2026-12-28: raise it just enough for the
  fix above). Measured 2905 B (2808 B before the fix), plus a 39 B margin. `tests/layout.spec.ts`
  checks it.
