// Stage contract (docs/adr/0005-stage-structure.md, amends 0004): how a scene plays on the one
// persistent screen while the reader scrolls. Pure data and validation, no Astro modules.
// The page layout (src/apple/) no longer plays the stage: the content keeps this data and the
// schema still validates it, so the stage can come back without rewriting the chapters.
//
// Units, so authors can read a scene without code:
//   at       scroll position inside the scene, in viewport heights. 0 = the scene's top reaches the
//            top of the screen; negative = while the scene is still coming in from below.
//   box      a rectangle of a capture, [left, top, right, bottom] in % of the capture, plus an
//            optional fifth number: the camera zoom (default: as close as fits, up to the preset max).
//   diagram  geometry in % of the screen: [left, top, width, height] (vw, vh).
import { z } from 'astro/zod';
import { screenPoses } from './presets';

const at = z.number().min(-1).max(5);
const pct = z.number().min(-10).max(110);

export const box = z
  .array(z.number())
  .min(4)
  .max(5)
  .superRefine((b, ctx) => {
    const [l, t, r, btm, zoom] = b as [number, number, number, number, number?];
    if (!(l < r && t < btm)) ctx.addIssue({ code: 'custom', message: 'box is [left, top, right, bottom] with left < right and top < bottom' });
    if ([l, t, r, btm].some((v) => v < -10 || v > 110)) ctx.addIssue({ code: 'custom', message: 'box values are % of the capture' });
    if (zoom !== undefined && (zoom < 1 || zoom > 4)) ctx.addIssue({ code: 'custom', message: 'zoom is between 1 and 4' });
  });

/** One camera stop: at scroll position `at`, the camera frames `focus` ('full' = whole capture). */
export const cameraStop = z.object({
  at,
  focus: z.string().min(1),
  // The capture is faded out at this stop (fades in or out between stops).
  hidden: z.boolean().default(false),
});

/**
 * A loop file in public/media/: lower-case name, .mp4 (H.264) or .webm. Same frame as the poster
 * capture (16:10 wide, the capture's crop), so rings and flow edges line up; muted, a few seconds,
 * under 2 MB (docs/adr/0002-video-self-hosted.md).
 */
export const videoFile = z.string().regex(/^[a-z0-9][a-z0-9.-]*\.(mp4|webm)$/, 'a file name in public/media/, ending in .mp4 or .webm');

export const ring = z.object({
  // Text on the ring's tab, shown while the ring is on.
  label: z.string().min(1),
  box,
  // Box on the phone capture, when the capture has one; without it the ring is not drawn on phones.
  boxNarrow: box.optional(),
  on: at,
  off: at,
  // Dims everything around the ring (spotlight).
  dim: z.boolean().default(false),
  // Where the label tab sits: above the ring, or below it when text sits just above.
  tab: z.enum(['above', 'below']).default('above'),
  tabNarrow: z.enum(['above', 'below']).optional(),
});

const flowLayer = z.object({
  // Width and height of the capture in its own pixels; paths and steps use these coordinates.
  viewBox: z.tuple([z.number().positive(), z.number().positive()]),
  // SVG path data drawn over the capture, in data-flow order (source to target).
  paths: z.array(z.string().regex(/^[MLCQZ0-9 .,-]+$/i)).min(1),
  // Steps of the flow: dimmed until the flow reaches them at `at`. Edge i appears just before step i.
  steps: z.array(z.object({ box: z.tuple([z.number(), z.number(), z.number(), z.number()]), at })).default([]),
});

export const shot = z
  .object({
    // Id of a capture in content/captures/<locale>/.
    capture: z.string().min(1),
    camera: z.array(cameraStop).min(1),
    // Phone stops, when the phone needs a different path (default: `camera`).
    cameraNarrow: z.array(cameraStop).min(1).optional(),
    // Named boxes the camera stops can frame.
    focus: z.record(z.string(), box).default({}),
    // Phone boxes. On a phone capture they replace `focus`; on a wide capture they add to it.
    focusNarrow: z.record(z.string(), box).default({}),
    // false: the camera may show past the capture's edge (wide shots that need to stay centred).
    clamp: z.boolean().default(true),
    rings: z.array(ring).default([]),
    // Data-flow edges drawn over the capture (dashes travel source to target).
    flow: flowLayer.extend({ narrow: flowLayer.optional() }).optional(),
    // A video on the stage: a short muted loop whose poster is this shot's capture. Until the
    // loop exists, `tag` marks the slot (shown in `pnpm dev` only; the build shows the poster as a
    // plain still). With `loop`, the scene plays the file for its theme while
    // the scene is on screen (cinematic path only; fallback and reduced motion show the poster).
    video: z
      .object({
        tag: z.string().min(1).optional(),
        loop: z.object({ light: videoFile, dark: videoFile }).optional(),
      })
      .refine((v) => v.tag || v.loop, { message: 'video: give a tag (slot) or a loop (files)' })
      .optional(),
  })
  .superRefine((s, ctx) => {
    const names = new Set(['full', ...Object.keys(s.focus), ...Object.keys(s.focusNarrow)]);
    [...s.camera, ...(s.cameraNarrow ?? [])].forEach((stop, i) => {
      if (!names.has(stop.focus)) ctx.addIssue({ code: 'custom', message: `camera stop ${i + 1}: no focus box named "${stop.focus}"`, path: ['camera'] });
    });
    s.rings.forEach((r, i) => {
      if (r.on >= r.off) ctx.addIssue({ code: 'custom', message: `ring ${i + 1}: on must be lower than off`, path: ['rings', i] });
    });
    if (s.flow && s.flow.steps.length > 0 && s.flow.steps.length < s.flow.paths.length) {
      ctx.addIssue({ code: 'custom', message: 'flow: give each edge a step (or none at all)', path: ['flow'] });
    }
  });

/** A screen pose change: the whole screen moves (tilt, shrink into a diagram node, tilt away). */
export const screenStop = z.object({ at, pose: z.enum(screenPoses) });

const rect = z.tuple([pct, pct, pct, pct]);

export const stageNode = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  // node: a box with a title; group: a dashed frame; tag: a short label; note: small print.
  kind: z.enum(['node', 'group', 'tag', 'note']),
  title: z.string().optional(),
  sub: z.string().optional(),
  label: z.string().optional(),
  // Names shown one after another, in place of the title.
  cycle: z.array(z.string().min(1)).min(2).max(4).optional(),
  // Small run boxes that appear and fade (0 to 3).
  runs: z.number().int().min(0).max(3).default(0),
  box: rect,
  boxNarrow: rect,
  // false: not drawn on phones.
  narrow: z.boolean().default(true),
  // true: hangs under the screen shrunk into its node; follows the screen's bottom edge on screens
  // taller than 16:10, where the screen is shorter (presets.ts, tallDevice).
  below: z.boolean().default(false),
  at,
});

const edgeGeo = z.tuple([pct, pct, z.number().min(0).max(100)]);
export const stageEdge = z
  .object({
    id: z.string().regex(/^[a-z][a-z0-9-]*$/),
    // Data-flow direction: r (to the right), u (up), d (down); phones use dirNarrow when given.
    // A bus is a plain joining line (no dashes, no arrowhead) laid out the same way.
    dir: z.enum(['r', 'u', 'd']),
    dirNarrow: z.enum(['r', 'u', 'd']).optional(),
    bus: z.boolean().default(false),
    // [x, y, length]: start point in vw/vh, length in vw (horizontal) or vh (vertical).
    // Without `wide` the edge is drawn on phones only.
    wide: edgeGeo.optional(),
    narrow: edgeGeo,
    // As on nodes: hangs under the screen in its node.
    below: z.boolean().default(false),
    at,
  });

export const stageDiagram = z.object({
  nodes: z.array(stageNode).min(1),
  edges: z.array(stageEdge).default([]),
});

export const stage = z.object({
  screen: z.array(screenStop).min(1).optional(),
  shots: z.array(shot).min(1),
  // Diagram drawn around the shrunk screen.
  diagram: stageDiagram.optional(),
});

/** What the fallback and reduced-motion paths show for the scene: one framed still. */
export const still = z.object({
  capture: z.string().min(1),
  // Static focus highlights (reduced motion keeps them; nothing moves).
  rings: z.array(box).default([]),
  ringsNarrow: z.array(box).default([]),
  // Phones show this part of the wide capture instead of the whole of it; this wins over the
  // capture's phone version (for a still whose phone capture reads too small).
  cropNarrow: box.optional(),
  // Up to two more captures as small framed insets.
  insets: z.array(z.string().min(1)).max(2).default([]),
  insetSide: z.enum(['start', 'end']).default('end'),
  // The stage shot has a video slot: `pnpm dev` shows the slot mark (play sign and tag) on the
  // still; the build shows the still alone.
  video: z.boolean().default(false),
  // Draws the stage shot's flow edges over the still (same capture).
  flow: z.boolean().default(false),
});

export type Box = z.infer<typeof box>;
export type CameraStop = z.infer<typeof cameraStop>;
export type Ring = z.infer<typeof ring>;
export type Shot = z.infer<typeof shot>;
export type StageNode = z.infer<typeof stageNode>;
export type StageEdge = z.infer<typeof stageEdge>;
export type Stage = z.infer<typeof stage>;
export type Still = z.infer<typeof still>;
