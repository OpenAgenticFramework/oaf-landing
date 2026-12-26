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
