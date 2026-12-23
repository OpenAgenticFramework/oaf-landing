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
 * Camera framing per screen shape.
 *   tx, ty   where the focus box centre lands, as a share of the viewport (ty .37: upper part,
 *            so the caption plate in the lower third never covers what the sentence names)
 *   aw, ah   share of the viewport the focus box may fill
 *   kmax     closest zoom
 *   hs       capture height in vw (16:10 wide capture = 62.5vw; 390x844 phone capture = 216.4vw)
 *   hv       capture height as a share of the viewport height at the reference size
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
