# 0003. Three token layers, one swap point for the look

Date: 2026-12-22. Status: accepted.

## Context

User decision: a new look for the site, not the oaf-ui tokens. The look is being designed in
parallel. The scaffold must not wait for it, and adopting it must not touch components.

## Decision

- `src/styles/tokens.css` holds three layers: `--oaf-ref-*` raw values, semantic tokens
  (`--oaf-color-*`, `--oaf-text-*`, `--oaf-space-*`, `--oaf-radius-*`, `--oaf-motion-*`, ...) and
  component tokens (`--oaf-frame-*`, `--oaf-diagram-*`, `--oaf-button-*`, `--oaf-rail-*`,
  `--oaf-scene-*`).
- Components, layouts, `base.css` and `scenes.css` read semantic and component tokens only.
  `scripts/check-boundaries.mjs` fails on a raw `--oaf-ref-*` token or a raw colour there.
- The values are neutral placeholders now (greys, system font stack). The new look replaces this
  one file; the contract for the replacement is in the file header and the README.
- Light on `:root`, dark on `[data-theme='dark']` and, with no stored choice, through
  `prefers-color-scheme`. Motion durations collapse to `0ms` under reduced motion.
- Plain CSS with Astro scoped styles; no Tailwind.

## Consequences

- The dark values appear twice (toggle and system preference). A future `light-dark()` version can
  remove that, once browser support is wide enough for this audience.
- Screenshots of the product will not match the site's look; that is expected with a new look.

## Update, 2026-12-22

Look A "Signage" (a design exploration kept outside this repository) is adopted as `src/styles/tokens.css`, with
the three layers and every name kept and new names added (`--oaf-stage-*`, `--oaf-code-*`
colours, `--oaf-text-scene`, shadows). Colours resolve through `light-dark()`, so the dark values
are written once. Fonts: Atkinson Hyperlegible Next and Mono, self-hosted in `public/fonts/` with
their OFL licence files. `check-boundaries` now covers every style file except `tokens.css`, and
`src/scene` (its CSS is generated into the page).
