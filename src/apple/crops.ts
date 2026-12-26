// Which picture each chapter shows, and the window of the capture it shows.
// Boxes are [left, top, right, bottom] in % of the capture. `narrow` crops the phone capture
// (390 CSS px wide, 844 tall; Runs 1200 tall), shown at about its own size, so its text reads as it does in the app.
// `wide` crops the desktop capture (1440 x 900); each window ends on whole controls. Change has none:
// on desktop its open menu covers labels beside it, and the menu alone is too small to fill the
// column sharply. A chapter with a diagram shows no capture.
export type Box = [number, number, number, number];

export interface ShotPlan {
  capture: string;
  /** Desktop window; null when the desktop row is too wide to read at the column's size, so wide
   * screens also show the phone window (at most about its own size). */
  wide: Box | null;
  narrow: Box;
}

export const shots: Record<string, ShotPlan> = {
  top: { capture: 'home', wide: null, narrow: [3, 27.5, 97, 74] },
  describe: { capture: 'assistant-describe', wide: [28, 6.6, 72, 55.3], narrow: [2, 19.5, 98, 62.4] },
  shape: { capture: 'agent-model-tools', wide: [23, 24, 53, 75], narrow: [3, 46, 97, 86] },
  change: { capture: 'model-picker', wide: null, narrow: [9.3, 30.4, 91.4, 66.2] },
  local: { capture: 'providers', wide: null, narrow: [1, 29, 99, 53] },
  trace: { capture: 'run-trace', wide: null, narrow: [3, 36.5, 97, 73] },
};

/** Inline style that shows `box` of an image inside a frame with the box's aspect ratio. */
export function cropStyle(box: Box, w: number, h: number) {
  const [l, t, r, b] = box;
  const bw = r - l;
  const bh = b - t;
  return {
    frame: `aspect-ratio: ${((bw * w) / (bh * h)).toFixed(4)}`,
    img: `width: ${((100 / bw) * 100).toFixed(3)}%; left: ${((-l / bw) * 100).toFixed(3)}%; top: ${((-t / bh) * 100).toFixed(3)}%`,
  };
}
