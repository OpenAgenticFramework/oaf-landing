# 0004. Scene system: content-driven, CSS scroll-driven animations

Date: 2026-12-22. Status: accepted.

## Context

User addition: the landing must be cinematic. Scroll-driven storytelling, one idea per scene,
real UI captures as protagonists, camera-like moves, still low load, and a full reduced-motion
path. The storyboard (by the product owner, kept outside this repository) defines five presets:
push-in, pan, reveal-steps, focus, handoff. Scenes must be content, like everything else.

## Decision

- A section declares `scene: { pin, pinNarrow, length, beats: [...] }`. Each beat has a `preset`,
  an optional `media` index (which visual of the section it plays on) and `focus` points in % of
  the capture (`x`, `y`, `scale`, optional ring size `w`, `h`). The schema
  (`src/scene/schema.ts`) rejects presets without the data they need.
- `src/scene/timeline.ts` (pure TypeScript) splits the scene's progress evenly between beats and
  writes small per-scene `@keyframes` (camera transform, layer opacity, curtain, rings). Only
  `transform` and `opacity` are animated. Camera zoom uses `translate() scale()` with origin 0 0,
  so the zoomed area never leaves the frame.
- `src/styles/scenes.css` attaches them inside `@supports (animation-timeline: view())` and
  `prefers-reduced-motion: no-preference`, to the section's named `view-timeline` (`--scene`).
  Scroll ranges, lengths and the hand-off scale are `--oaf-motion-scene-*` tokens.
- Pinning is `position: sticky` inside a taller section; wide screens by default, phones only when
  the scene says `pinNarrow` (storyboard: scenes 2, 4 and 7), at 60% of the length.
- No JavaScript for scenes. The page script stays under 2 KB (theme toggle, step index).

Three paths, each complete:

| Path | When | What the reader sees |
|---|---|---|
| Cinematic | scroll-driven animations supported, motion allowed | camera moves, cuts, hand-offs, pinned scenes |
| Fallback | no support, or `?scenes=off` (used by the smoke test) | every visual still, at rest, side by side or stacked; text always visible |
| Reduced motion | `prefers-reduced-motion: reduce` | as the fallback, plus numbered rings on the focus areas; diagrams keep arrowheads and chevrons |

## Consequences

- Body copy is one block per section; the storyboard's "text changes per beat" in scene 2 is not
  built yet.
- Captures 11 (agent builder) and 17 (add a provider) do not exist; scenes 2 and 6 play on one
  capture each, and their missing beats are comments in the section files.
- A stage holds up to three visuals (scene 7 uses three).
- Focus points are tied to a capture's layout: a new capture means checking its points.
- Pans on phones keep the same keyframes; the storyboard's "focus instead of pan on narrow screens"
  is not built.
- Cross-document view transitions are not used (single page).

## Amendment, 2026-12-22 (0005)

Structure A "Stage" replaces the per-section scenes: one persistent stage for the page, driven by
every scene's view timeline (`docs/adr/0005-stage-structure.md`). What changes from this record:

- `scene: { pin, pinNarrow, length, beats }` with even beat shares is replaced by a `stage` block
  with explicit camera stops (`at`, in viewport heights), named focus boxes, rings with labels,
  flow overlays and screen poses. The five presets survive as vocabulary: a push-in or pan is a
  sequence of camera stops, a focus is a ring, a hand-off is a dissolve between two shots, and
  reveal-steps is the order of diagram nodes and flow steps.
- `src/scene/timeline.ts` and `attrs.ts` are gone; `src/scene/stage.ts` plans the whole page.
- `src/styles/scenes.css` is replaced by `stage.css` and `story.css`; the `--oaf-motion-scene-*`
  tokens are no longer used.
- The step index and its "Step N of M" labels are replaced by the chapter scrubber.
- Still true: content-driven, CSS only, three complete paths, `transform` and `opacity` only.
