// Named camera and screen presets for the stage (docs/adr/0005-stage-structure.md). Content picks
// them by name; geometry lives here so a new scene needs no code. Pure values, no Astro.

/**
 * Screen poses: where the persistent screen sits. One CSS transform per pose, wide and narrow.
 *   full         fills the viewport (the camera works inside it)
 *   hero         tilted to the right, at the start of the story
 *   node-center  shrunk into a diagram node in the middle (Why run it)
 *   node-left    shrunk into a diagram node on the left (Yours)
 *   away         tilted away to the right at the end (Install)
 */
export const screenPoses = ['full', 'hero', 'node-center', 'node-left', 'away'] as const;
export type ScreenPose = (typeof screenPoses)[number];

export const poseTransform: Record<'wide' | 'narrow', Record<ScreenPose, string>> = {
  wide: {
    full: 'translate(0vw, 0vh) scale(1) rotateY(0deg) rotateX(0deg)',
    hero: 'translate(13vw, -9vh) scale(.62) rotateY(-16deg) rotateX(5deg)',
    'node-center': 'translate(-1.5vw, -21vh) scale(.26) rotateY(0deg) rotateX(0deg)',
    'node-left': 'translate(-19vw, -21vh) scale(.22) rotateY(0deg) rotateX(0deg)',
    away: 'translate(25vw, -12vh) scale(.5) rotateY(-18deg) rotateX(5deg)',
  },
  narrow: {
    full: 'translate(0vw, 0vh) scale(1) rotateY(0deg) rotateX(0deg)',
    hero: 'translate(10vw, -22vh) scale(.42) rotateY(-14deg) rotateX(4deg)',
    'node-center': 'translate(0vw, -19vh) scale(.33) rotateY(0deg) rotateX(0deg)',
    'node-left': 'translate(-20vw, -17vh) scale(.21) rotateY(0deg) rotateX(0deg)',
    away: 'translate(20vw, -28vh) scale(.3) rotateY(-16deg) rotateX(4deg)',
  },
};

/**
 * Camera framing per screen shape. "Screen" is the device the camera works in: the viewport, or a
 * 16:10 box on screens taller than 16:10 (stage.css); the camera moves in its container units.
 *   tx, ty   where the focus box centre lands, as a share of the screen (ty .37: upper part,
 *            so the caption plate in the lower third never covers what the sentence names)
 *   aw, ah   share of the screen the focus box may fill
 *   kmax     closest zoom
 *   hs       capture height in screen widths x 100 (16:10 wide capture = 62.5; 390x844 phone capture = 216.4)
 *   hv       capture height as a share of the screen height at the reference size
 */
export interface CameraMode {
  tx: number;
  ty: number;
  aw: number;
  ah: number;
  kmax: number;
  hs: number;
  hv: number;
}

export const cameraModes = {
  /** Wide screen, wide capture (reference 1440x900: the capture fills the viewport). */
  wide: { tx: 0.5, ty: 0.37, aw: 0.86, ah: 0.52, kmax: 1.8, hs: 62.5, hv: 1.0 },
  /** Phone, phone capture (reference 390x844). */
  narrowPhone: { tx: 0.5, ty: 0.3, aw: 0.94, ah: 0.5, kmax: 1.7, hs: 216.4, hv: 1.0 },
  /** Phone, wide capture: a close-up on the part the sentence names. */
  narrowWide: { tx: 0.5, ty: 0.3, aw: 0.96, ah: 0.5, kmax: 2.5, hs: 62.5, hv: 0.289 },
} satisfies Record<string, CameraMode>;

/**
 * Zoom cap per screen, so a camera push-in never blows a capture up past its source pixels:
 * the zoom stays at or under src / (viewport width x DPR x target), where src is the width of the
 * capture file the screen gets. The cap is a CSS variable (--cap) worked out from the screen's
 * width and resolution steps below (lower bounds, so the real ratio stays within a step of the
 * target: about 0.93 measured where the cap applies); every generated camera zoom is
 * min(zoom, --cap), so a floor never raises a shot above its planned zoom.
 *   target   source px per device px to keep (1 = never upscaled)
 *   floor    smallest cap on every screen, so the push-in never vanishes: on wide screens at DPR 1
 *            to 1.75 the strict cap leaves no or almost no push-in (1.0 at 3840 x 2160 and at
 *            2560 x 1440, DPR 1.5)
 *   dense    smallest cap on screens of `dpr` or more: there the strict cap leaves almost no push-in
 *            (about 1.09 at 1440 x 900, DPR 2), while the zoomed capture still has at least one source
 *            px per CSS px (2 at 1440 px wide), as sharp as on a DPR 1 screen. 1.3 was picked from
 *            1.25 to 1.5 (docs/adr/0005): 0.77 source px per device px at 1440 x 900, DPR 2
 *   dpr      resolution steps (dppx)
 *   widths   viewport width steps (CSS px): from, to and growth per step
 */
export const sharpness = {
  target: 0.95,
  floor: 1.15,
  dense: { dpr: 2, zoom: 1.3 },
  dpr: [1, 1.1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.6, 2.75, 3, 3.5, 4],
  widths: { from: 320, to: 3840, step: 1.05 },
};

/**
 * Stage diagrams on short wide screens (landscape phones 761 px and wider; narrower ones get the
 * phone stage): the diagram geometry (vw, vh) is drawn
 * for screens about 16:10, where the header and the caption plate leave the band from about 6 to
 * 63 vh free. On short screens the header and plate take more of the height, so the diagram and
 * the screen shrunk into its node are scaled together about the screen centre by `scale`, and moved
 * so the diagram's top (`from`, in vh) sits at `top` (under the header).
 */
export const shortDiagram = {
  query: '(min-width: 761px) and (max-height: 30rem)',
  scale: 0.8,
  from: 6,
  top: '4rem',
};

/**
 * Screens taller than the 16:10 captures (portrait tablets, 4:3): the device keeps the captures'
 * shape, `height` vw tall and centred (stage.css, same query). A screen shrunk into a diagram node
 * keeps its centre but is shorter than on a full-height device, so diagram parts drawn under it
 * (`below`) move up by the difference: scale x (50vh - height/2 vw).
 */
export const tallDevice = {
  query: '(min-width: 761px) and (max-aspect-ratio: 16 / 10)',
  height: 62.5,
};

/** Easing between keyframes of every scroll-driven move (slow in, slow out). */
export const stageEase = 'cubic-bezier(.45,0,.2,1)';

/** Fade lengths, in viewport heights of scroll. */
export const timing = {
  ringFade: 0.08,
  nodeIn: [0.1, 0.05] as const,
  edgeIn: [0.08, 0.06] as const,
  // Diagram parts leave this far before the scene ends.
  diagramOut: [0.8, 0.6] as const,
  stepDim: [0.1, 0.06] as const,
  flowEdgeLead: 0.14,
  flowEdgeIn: [0.06, 0.04] as const,
};

/**
 * Caption plate timing. `lead` is the first scene (shown at once, leaves as the camera starts),
 * `last` the final scene (arrives and stays), `default` every other scene (arrives as the scene
 * comes in and holds until the scene ends: the plate rides up with the scene's end and fades in
 * the last quarter viewport, under the header, as the next plate arrives below it).
 */
export const captionStops = {
  lead: () => [
    { at: 0, show: true },
    { at: 0.3, show: true },
    { at: 0.6, show: false, lift: true },
  ],
  last: () => [
    { at: -0.55, show: false },
    { at: -0.15, show: true },
  ],
  default: (length: number) => [
    { at: -0.55, show: false },
    { at: -0.2, show: true },
    { at: length - 0.25, show: true },
    { at: length, show: false, lift: true },
  ],
};
