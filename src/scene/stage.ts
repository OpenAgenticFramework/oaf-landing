// Turns the scenes of a page (content) into the stage plan: generated CSS keyframes on named
// scroll timelines, and the class names the stage markup needs. Pure: no Astro, no DOM.
//
// Timing model: each scene section is `length` viewport heights tall and owns a view timeline
// (--sc-<id>) over its `cover` range, which is (length + 1) viewport heights of scroll. A content
// position `at` (viewport heights from the moment the section top meets the screen top) maps to
// (at + 1) / (length + 1) of that range. Every keyframe holds its first and last value to 0% and
// 100%, and animations fill both ways, so a part is at rest outside its scene.
import { cameraModes, captionStops, poseTransform, sharpness, shortDiagram, stageEase, tallDevice, timing, type CameraMode, type ScreenPose } from './presets';
import type { Box, CameraStop, Shot, Stage, StageEdge, StageNode, Still } from './schema';

export interface StageScene {
  /** Section anchor: unique and CSS-safe. */
  id: string;
  length: number;
  stage: Stage;
}

export interface RingView {
  cls: string;
  label: string;
  dim: boolean;
  wide?: { style: string; below: boolean };
  narrow?: { style: string; below: boolean };
}

export interface FlowView {
  /** One SVG per layer: wide (also used on phones when there is no narrow layer) and narrow. */
  layers: Array<{
    only: 'all' | 'wide' | 'narrow';
    viewBox: string;
    dims: Array<{ cls: string; x: number; y: number; width: number; height: number }>;
    edges: Array<{ cls: string; d: string }>;
  }>;
}

export interface ShotView {
  cls: string;
  /** Anchor of the scene the shot belongs to. */
  scene: string;
  capture: string;
  /** The capture has a phone version (shown on narrow screens). */
  narrowCapture: boolean;
  rings: RingView[];
  flow?: FlowView;
  videoTag?: string;
  /** Loop file names (public/media/) per theme; the capture is the poster. */
  loop?: { light: string; dark: string };
}

export interface DiagramView {
  scene: string;
  nodes: Array<StageNode & { cls: string }>;
  edges: Array<StageEdge & { cls: string }>;
}

export interface StagePlan {
  /** Global CSS: wide keyframes and everything not tied to a screen width. */
  css: string;
  /** CSS for narrow screens (goes inside the narrow media query). */
  cssNarrow: string;
  /** Value for `timeline-scope`, so the fixed stage can read every scene's timeline. */
  scope: string;
  /** Scenes that move the screen, outermost first (one nested rig each). */
  rigs: string[];
  shots: ShotView[];
  diagrams: DiagramView[];
}

const fmt = (v: number) => {
  const s = v.toFixed(3).replace(/\.?0+$/, '');
  return s === '-0' || s === '' ? '0' : s;
};

/** Position inside the scene's cover range, in % (see the timing model above). */
export const pct = (at: number, length: number) => Math.max(0, Math.min(100, ((at + 1) / (length + 1)) * 100));

type Props = Record<string, string | number>;

function keyframes(name: string, length: number, stops: Array<[number, Props]>): string {
  const sorted = [...stops].sort((a, b) => a[0] - b[0]);
  const rows: Array<[number, Props]> = [
    [0, sorted[0]![1]],
    ...sorted.map(([at, p]): [number, Props] => [pct(at, length), p]),
    [100, sorted.at(-1)![1]],
  ];
  const seen = new Set<string>();
  const body = rows.map(([at, p]) => {
    let key = fmt(at);
    if (seen.has(key)) key = fmt(at + 0.01);
    seen.add(key);
    const decl = Object.entries(p).map(([k, v]) => `${k}:${v}`).join(';');
    return `${key}%{${decl};animation-timing-function:${stageEase}}`;
  });
  return `@keyframes ${name}{${body.join('')}}`;
}

const attach = (cls: string, anim: string, scene: string) =>
  `.cine .${cls}{animation:${anim} linear both;animation-timeline:--sc-${scene};animation-range:cover 0% cover 100%}`;

/**
 * Camera transform that frames `focus` (a box in % of the capture, or 'full'), and its zoom k.
 * The shot is laid out at its largest zoom (--K, see planShot) and the transform scales it by
 * zoom / --K, so the browser rasterises the capture at full detail and only ever scales down.
 * The zoom on screen is min(k, --cap) (presets.ts, sharpness): the framing below is the same
 * formula as for a fixed k, written in CSS so it follows the cap.
 */
export function camera(focus: Box | 'full', mode: CameraMode, clamp = true): { transform: string; k: number } {
  let k: number;
  let cx: number;
  let cy: number;
  if (focus === 'full') {
    if (mode !== cameraModes.narrowWide) return { transform: 'translate(0cqw, 0cqh) scale(calc(1 / var(--K)))', k: 1 };
    [k, cx, cy] = [1, 0.5, 0.5];
  } else {
    const [x0, y0, x1, y1, zoom] = focus.map((v, i) => (i < 4 ? v / 100 : v)) as [number, number, number, number, number?];
    cx = (x0 + x1) / 2;
    cy = (y0 + y1) / 2;
    k = Math.min(mode.kmax, mode.aw / (x1 - x0), mode.ah / ((y1 - y0) * mode.hv));
    if (zoom !== undefined) k = zoom;
    k = Math.max(k, 1);
  }
  // Vertical clamp applies when the zoomed capture is taller than the screen (k * hv >= 1). With
  // hv = 1 that holds for every zoom; a narrow close-up (hv < 1) that passes it keeps its fixed zoom.
  const capped = k > 1 && (mode.hv >= 1 || k * mode.hv < 1);
  if (!capped) {
    let left = mode.tx - k * cx;
    if (clamp) left = Math.min(0, Math.max(1 - k, left));
    let top = mode.ty - k * cy * mode.hv;
    if (clamp && k * mode.hv >= 1) top = Math.min(0, Math.max(1 - k * mode.hv, top));
    const tyEff = top + k * cy * mode.hv;
    return {
      transform: `translate(${fmt(left * 100)}cqw, calc(${fmt(tyEff * 100)}cqh - ${fmt(k * cy * mode.hs)}cqw)) scale(calc(${fmt(k)} / var(--K)))`,
      k,
    };
  }
  const z = `min(${fmt(k)}, var(--cap))`;
  const free = `calc((${fmt(mode.tx)} - ${z} * ${fmt(cx)}) * 100cqw)`;
  const x = clamp ? `clamp(calc((1 - ${z}) * 100cqw), ${free}, 0cqw)` : free;
  const y =
    mode.hv >= 1
      ? clamp
        ? `calc(clamp(calc((1 - ${z} * ${fmt(mode.hv)}) * 100cqh), calc((${fmt(mode.ty)} - ${z} * ${fmt(cy * mode.hv)}) * 100cqh), 0cqh) + ${z} * ${fmt(cy * mode.hv * 100)}cqh - ${z} * ${fmt(cy * mode.hs)}cqw)`
        : `calc(${fmt(mode.ty * 100)}cqh - ${z} * ${fmt(cy * mode.hs)}cqw)`
      : `calc(${fmt(mode.ty * 100)}cqh - ${z} * ${fmt(cy * mode.hs)}cqw)`;
  return { transform: `translate(${x}, ${y}) scale(calc(${z} / var(--K)))`, k };
}

/**
 * Short wide screens (presets.ts, shortDiagram): the stage diagrams and the screen poses that sit in
 * a diagram node get the same fit (scale about the screen centre, then a move up or down). The
 * variables are identity elsewhere. Every wide pose carries the prefix, so the keyframes of a rig
 * keep one function list and interpolate.
 */
const shortFit = (p: ScreenPose) =>
  p.startsWith('node-') ? 'translate(0px, var(--sd-y, 0px)) scale(var(--sd-s, 1))' : 'translate(0px, 0px) scale(1)';

export function shortDiagramCss(): string {
  const { query, scale, from, top } = shortDiagram;
  return [
    `@media ${query}{:root{--sd-s:${fmt(scale)};--sd-y:calc(${top} - ${fmt(50 - scale * (50 - from))}vh)}}`,
    '.sd{transform:translateY(var(--sd-y, 0px)) scale(var(--sd-s, 1))}',
  ].join('\n');
}

/** Zoom on screen for a planned zoom k: the cap applies above 1. */
const capZoom = (k: number) => (k > 1 ? `min(${fmt(k)}, var(--cap))` : '1');

/**
 * The zoom cap (presets.ts, sharpness) as CSS: --dpr and --vwn are the screen's resolution and
 * width steps (lower bounds), --src the width of the capture file the screen gets
 * (StageStyles.astro), --kmin the smallest cap (sharpness.floor, or sharpness.dense on dense
 * screens), --cap the largest zoom that keeps the target on that screen.
 */
export function capCss(): string {
  const { target, floor, dense, dpr, widths } = sharpness;
  const steps: number[] = [];
  for (let w = widths.from; w <= widths.to; w = Math.round(w * widths.step)) steps.push(w);
  return [
    `:root{--dpr:1;--vwn:${widths.from};--kmin:${fmt(floor)}}`,
    ...dpr.slice(1).map((d) => `@media (min-resolution: ${d}dppx){:root{--dpr:${d}}}`),
    `@media (min-resolution: ${dense.dpr}dppx){:root{--kmin:${fmt(dense.zoom)}}}`,
    ...steps.slice(1).map((w) => `@media (min-width: ${w}px){:root{--vwn:${w}}}`),
    `.shot{--cap:max(var(--kmin), calc(var(--src, 2880) / (var(--vwn) * var(--dpr) * ${fmt(target)})))}`,
  ].join('\n');
}

/** Inline position of a box (in % of the capture) over the capture. */
export const boxStyle = (b: Box) =>
  `left:${fmt(b[0])}%;top:${fmt(b[1])}%;width:${fmt(b[2] - b[0])}%;height:${fmt(b[3] - b[1])}%`;

/** Camera zoom in effect at scroll position `at` (the last stop at or before it). */
function zoomAt(stops: CameraStop[], zooms: Map<string, number>, at: number): number {
  let k = 1;
  for (const s of stops) if (s.at <= at) k = zooms.get(s.focus) ?? k;
  return k;
}

function planShot(scene: StageScene, shot: Shot, j: number, narrowCapture: boolean, css: string[], cssNarrow: string[]): ShotView {
  const { id, length } = scene;
  const cls = `sh-${id}-${j}`;

  // Each shot is laid out at its largest zoom on that screen (--K times the screen: the largest
  // planned zoom, capped by --cap) and scaled down by the camera: browsers rasterise a
  // scroll-animated layer at its layout size, so a shot laid out at 1x and scaled up would show soft
  // captures and unreadable ring tabs.
  const plan = (stops: CameraStop[], boxFor: (name: string) => Box | 'full', mode: CameraMode) => {
    const zoom = new Map<string, number>();
    const cams = stops.map((s) => camera(boxFor(s.focus), mode, shot.clamp));
    stops.forEach((s, i) => zoom.set(s.focus, cams[i]!.k));
    const base = Math.max(...zoom.values());
    const frames = stops.map((s, i): [number, Props] => [s.at, { transform: cams[i]!.transform, opacity: s.hidden ? 0 : 1 }]);
    // A close-up that keeps its fixed zoom (see camera) needs the full layout size.
    const fixed = cams.some((c) => c.k > 1 && !c.transform.includes('--cap'));
    return { zoom, base, frames, layout: fixed ? fmt(base) : capZoom(base) };
  };

  // Wide screens.
  const wide = plan(shot.camera, (name) => shot.focus[name] ?? 'full', cameraModes.wide);
  const wideZoom = wide.zoom;
  css.push(`.${cls}{--K:${wide.layout}}`, keyframes(`k-${cls}-w`, length, wide.frames), attach(cls, `k-${cls}-w`, id));

  // Narrow screens: a phone capture has its own boxes; a wide capture adds phone close-ups.
  const mode = narrowCapture ? cameraModes.narrowPhone : cameraModes.narrowWide;
  const boxes: Record<string, Box> = narrowCapture ? shot.focusNarrow : { ...shot.focus, ...shot.focusNarrow };
  const narrowStops = shot.cameraNarrow ?? shot.camera;
  const narrow = plan(narrowStops, (name) => boxes[name] ?? 'full', mode);
  const narrowZoom = narrow.zoom;
  cssNarrow.push(`.${cls}{--K:${narrow.layout}}`, keyframes(`k-${cls}-n`, length, narrow.frames), `.cine .${cls}{animation-name:k-${cls}-n}`);

  // Rings: stroke and label are divided by the on-screen scale at that beat (zoom / --K), so they
  // look the same size at every zoom (the zoom capped as the camera's).
  const rings = shot.rings.map((r, i): RingView => {
    const rc = `rg-${id}-${j}-${i}`;
    const f = timing.ringFade;
    css.push(
      keyframes(`k-${rc}`, length, [[r.on - f, { opacity: 0 }], [r.on, { opacity: 1 }], [r.off, { opacity: 1 }], [r.off + f, { opacity: 0 }]]),
      attach(rc, `k-${rc}`, id),
    );
    const mid = (r.on + r.off) / 2;
    const narrowBox = narrowCapture ? r.boxNarrow : r.box;
    return {
      cls: rc,
      label: r.label,
      dim: r.dim,
      wide: { style: `${boxStyle(r.box)};--k:calc(${capZoom(zoomAt(shot.camera, wideZoom, mid))} / var(--K))`, below: r.tab === 'below' },
      narrow: narrowBox
        ? { style: `${boxStyle(narrowBox)};--k:calc(${capZoom(zoomAt(narrowStops, narrowZoom, mid))} / var(--K))`, below: (r.tabNarrow ?? r.tab) === 'below' }
        : undefined,
    };
  });

  let flow: FlowView | undefined;
  if (shot.flow) {
    const layer = (spec: NonNullable<Shot['flow']>, only: 'all' | 'wide' | 'narrow', tag: string) => {
      const dims = spec.steps.map((st, i) => {
        const c = `fl-${id}-${j}-${tag}-s${i}`;
        const [a, b] = timing.stepDim;
        css.push(keyframes(`k-${c}`, length, [[st.at - a, { opacity: 0.78 }], [st.at + b, { opacity: 0 }]]), attach(c, `k-${c}`, id));
        const [x0, y0, x1, y1] = st.box;
        return { cls: c, x: x0 - 4, y: y0 - 4, width: x1 - x0 + 8, height: y1 - y0 + 8 };
      });
      const edges = spec.paths.map((d, i) => {
        const c = `fl-${id}-${j}-${tag}-e${i}`;
        const steps = spec.steps;
        if (steps.length > 0) {
          const t = i < steps.length ? steps[i]!.at - timing.flowEdgeLead : steps.at(-1)!.at;
          const [a, b] = timing.flowEdgeIn;
          css.push(keyframes(`k-${c}`, length, [[t - a, { opacity: 0 }], [t + b, { opacity: 1 }]]), attach(c, `k-${c}`, id));
        }
        return { cls: c, d };
      });
      return { only, viewBox: `0 0 ${spec.viewBox[0]} ${spec.viewBox[1]}`, dims, edges };
    };
    const narrow = shot.flow.narrow;
    flow = { layers: [layer(shot.flow, narrow ? 'wide' : 'all', 'w'), ...(narrow ? [layer(narrow, 'narrow', 'n')] : [])] };
  }

  // A slot tag shows only while there is no loop file.
  const loop = shot.video?.loop;
  return { cls, scene: id, capture: shot.capture, narrowCapture, rings, flow, videoTag: loop ? undefined : shot.video?.tag, loop };
}

function edgeGeometry(dir: 'r' | 'u' | 'd', [x, y, len]: [number, number, number]): string {
  if (dir === 'r') return `left:${fmt(x)}vw;top:calc(${fmt(y)}vh - 1.5px);width:${fmt(len)}vw;height:3px`;
  const top = dir === 'u' ? y - len : y;
  return `left:calc(${fmt(x)}vw - 1.5px);top:${fmt(top)}vh;width:3px;height:${fmt(len)}vh`;
}

/** Scale of the wide node pose the screen takes in a scene (presets.ts, poseTransform). */
function nodePoseScale(scene: StageScene): number {
  const pose = scene.stage.screen?.find((s) => s.pose.startsWith('node-'))?.pose;
  const m = pose ? /scale\(([\d.]+)\)/.exec(poseTransform.wide[pose]) : null;
  if (!m) throw new Error(`scene ${scene.id}: a diagram part is 'below' the screen, but the screen takes no node pose`);
  return Number(m[1]);
}

function planDiagram(scene: StageScene, css: string[], cssNarrow: string[]): DiagramView | undefined {
  const dg = scene.stage.diagram;
  if (!dg) return undefined;
  const { id, length } = scene;
  // Parts under the screen follow its bottom edge on tall screens (presets.ts, tallDevice).
  const below = (c: string) =>
    css.push(`@media ${tallDevice.query}{.${c}{margin-top:calc(${fmt(nodePoseScale(scene))} * (${fmt(tallDevice.height / 2)}vw - 50vh))}}`);
  const [outA, outB] = timing.diagramOut;
  const reveal = (c: string, at: number, [a, b]: readonly [number, number]) =>
    css.push(
      keyframes(`k-${c}`, length, [[at - a, { opacity: 0 }], [at + b, { opacity: 1 }], [length - outA, { opacity: 1 }], [length - outB, { opacity: 0 }]]),
      attach(c, `k-${c}`, id),
    );
  // A node box may grow to fit its text where the layout lets it (min-height, see stage.css).
  const rect = ([l, t, w, h]: [number, number, number, number], grow: boolean) =>
    `left:${fmt(l)}vw;top:${fmt(t)}vh;width:${fmt(w)}vw;height:${fmt(h)}vh${grow ? `;min-height:${fmt(h)}vh` : ''}`;
  const nodes = dg.nodes.map((n) => {
    const cls = `sd-${id}-${n.id}`;
    css.push(`.${cls}{${rect(n.box, n.kind === 'node')}}`);
    cssNarrow.push(`.${cls}{${rect(n.boxNarrow, n.kind === 'node')}}`);
    if (n.below) below(cls);
    reveal(cls, n.at, timing.nodeIn);
    return { ...n, cls };
  });
  const edges = dg.edges.map((e) => {
    const cls = `sd-${id}-${e.id}`;
    if (e.wide) css.push(`.${cls}{${edgeGeometry(e.dir, e.wide)}}`);
    cssNarrow.push(`.${cls}{${edgeGeometry(e.dirNarrow ?? e.dir, e.narrow)}}`);
    if (e.below) below(cls);
    reveal(cls, e.at, timing.edgeIn);
    return { ...e, cls };
  });
  return { scene: id, nodes, edges };
}

/**
 * @param scenes every scene of the page, in order
 * @param hasNarrowCapture whether a capture has a phone version
 */
export function planStage(scenes: StageScene[], hasNarrowCapture: (capture: string) => boolean): StagePlan {
  const css: string[] = [];
  const cssNarrow: string[] = [];
  const rigs: string[] = [];
  const shots: ShotView[] = [];
  const diagrams: DiagramView[] = [];

  scenes.forEach((scene, i) => {
    const { id, length, stage } = scene;
    css.push(`.cine .sc-${id}{view-timeline:--sc-${id} block}`);

    if (stage.screen) {
      rigs.push(id);
      for (const w of ['wide', 'narrow'] as const) {
        const pose = (p: ScreenPose) => (w === 'wide' ? `${shortFit(p)} ${poseTransform.wide[p]}` : poseTransform.narrow[p]);
        const frames = stage.screen.map((s): [number, Props] => [s.at, { transform: pose(s.pose) }]);
        (w === 'wide' ? css : cssNarrow).push(keyframes(`rig-${id}-${w}`, length, frames));
      }
      css.push(attach(`rig-${id}`, `rig-${id}-wide`, id));
      cssNarrow.push(`.cine .rig-${id}{animation-name:rig-${id}-narrow}`);
    }

    stage.shots.forEach((shot, j) => shots.push(planShot(scene, shot, j, hasNarrowCapture(shot.capture), css, cssNarrow)));
    const dg = planDiagram(scene, css, cssNarrow);
    if (dg) diagrams.push(dg);

    // Caption plate.
    const kind = i === 0 ? 'lead' : i === scenes.length - 1 ? 'last' : 'default';
    const stops = captionStops[kind](length).map((s): [number, Props] => [
      s.at,
      { opacity: s.show ? 1 : 0, transform: `translateY(${s.show ? '0' : 'lift' in s && s.lift ? '-2vh' : '3vh'})` },
    ]);
    css.push(keyframes(`k-cap-${id}`, length, stops), attach(`cap-${id}`, `k-cap-${id}`, id));
  });

  css.push(capCss(), shortDiagramCss());

  return {
    css: css.join('\n'),
    cssNarrow: cssNarrow.join('\n'),
    scope: scenes.map((s) => `--sc-${s.id}`).join(','),
    rigs,
    shots,
    diagrams,
  };
}

/** The flow edges of a shot, drawn still (no scroll timing): for the fallback and reduced motion. */
export function stillFlow(flow: NonNullable<Shot['flow']>): FlowView {
  const layer = (spec: NonNullable<Shot['flow']>, only: 'all' | 'wide' | 'narrow') => ({
    only,
    viewBox: `0 0 ${spec.viewBox[0]} ${spec.viewBox[1]}`,
    dims: [],
    edges: spec.paths.map((d) => ({ cls: '', d })),
  });
  return { layers: [layer(flow, flow.narrow ? 'wide' : 'all'), ...(flow.narrow ? [layer(flow.narrow, 'narrow')] : [])] };
}

export interface StillLayout {
  /** Inline style of the still frame on phones: a crop of a wide capture. */
  crop?: string;
  /** Inline style of the still view on phones: shifts a tall phone capture to its first ring. */
  shift?: string;
}

/** Phone layout of a still (fallback and reduced motion), from its crop or its first phone ring. */
export function stillLayout(still: Still, narrowCapture: boolean): StillLayout {
  const out: StillLayout = {};
  if (!narrowCapture && still.cropNarrow) {
    const [a, b, c, d] = still.cropNarrow.map((v) => v / 100) as [number, number, number, number];
    const fw = c - a;
    const fh = d - b;
    out.crop =
      `--cw:${fmt(100 / fw)}%;--cx:${fmt(fw < 1 ? (a / (1 - fw)) * 100 : 0)}%;` +
      `--cy:${fmt((b / (1 - fh)) * 100)}%;--car:${fmt(fw * 1440)}/${fmt(fh * 900)}`;
  }
  const first = still.ringsNarrow[0];
  if (narrowCapture && first) {
    // Phone capture 390x844 inside a frame of at most 64% of an 844 px screen: put the ring at 42%.
    const cy = ((first[1] + first[3]) / 2 / 100) * 844;
    const frame = 523;
    const sh = Math.min(Math.max(cy - 0.42 * frame, 0), 844 - frame);
    out.shift = `--my:-${fmt((sh / 844) * 100)}%`;
  }
  return out;
}
