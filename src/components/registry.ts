// The only place that knows every section kind. A new kind = one component + one line here +
// one schema variant in src/content.config.ts.
import Scene from './sections/Scene.astro';
import type { SectionKind } from './types';

export const sectionComponents = {
  scene: Scene,
} satisfies Record<SectionKind, unknown>;
