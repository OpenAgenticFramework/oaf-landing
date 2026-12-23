# 0002. Short muted loops served from the site itself

Date: 2026-12-22. Status: accepted (videos are placeholders until the user provides them).

## Context

The story uses short loops (10 to 12 s) of the product. The Astro docs recommend a hosted video
service because Astro has no native video handling. A third-party player brings scripts, cookies and
requests to other origins, which does not fit a free-software site with no tracking (user decision:
no analytics).

## Decision

- Clips are files in `public/media/`: short, muted, 16:9, H.264 MP4 (WebM optional), under 2 MB.
- `<video muted loop playsinline preload="none" poster>`; the poster is the matching screenshot.
- No autoplay with `prefers-reduced-motion: reduce`; a visible play/pause button (WCAG 2.2.2); a
  clip plays only while on screen. The script for this ships only on pages with a real clip.
- Until a clip exists, the media entry has no `src` and renders a framed placeholder: poster, play
  mark, "Video placeholder" tag and a caption that says what the clip will show.

## Consequences

- Bandwidth for clips is the host's. Long demos (minutes) would need a different answer; that is a
  question for the user.
- The real-video path is built but not yet exercised by a clip (no clip exists).

## Update, 2026-12-23

With the stage (0005), loops play on the stage screen over their poster capture: a shot's
`video.loop` names a `light` and a `dark` file in `public/media/`. A loop has the same frame as
its poster capture (16:10, the capture's crop) instead of 16:9, so focus boxes, rings and flow
edges line up. The script plays only the loops of the scene on screen and has a Pause button;
reduced motion never plays them. `preload="none"`: nothing is fetched until a loop first plays.
