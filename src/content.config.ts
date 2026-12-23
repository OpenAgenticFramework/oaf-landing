// The content contract. Every collection is keyed by locale: <collection>/<locale>/...
// Only pages/ and layouts/ read these collections; components receive typed props.
import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { stage, still } from './scene/schema';

/** Entry id = path relative to the collection base, without extension: 'en/home/03-shape'. */
const byPath = ({ entry }: { entry: string }) => entry.replace(/\.(md|ya?ml)$/, '');

const link = z.object({
  label: z.string().min(1),
  href: z.string().min(1),
});

const cta = link.extend({
  variant: z.enum(['primary', 'secondary', 'text']).default('secondary'),
});

// ---- Captures: one file per product capture. The scenes name them by id ('home'). ----
// Images are the same for every locale; the alt text is per locale.

const captures = defineCollection({
  loader: glob({ pattern: '**/*.yaml', base: './src/content/captures', generateId: byPath }),
  schema: ({ image }) =>
    z.object({
      // Wide capture (16:10, 2880x1800 or 1440x900), light and dark theme.
      light: image(),
      dark: image(),
      // Phone capture (390x844, or 780x1688 at 2x), when there is one. Phones use it instead of a close-up of the wide one.
      narrowLight: image().optional(),
      narrowDark: image().optional(),
      alt: z.string().min(1),
    }).refine((c) => !c.narrowLight === !c.narrowDark, { message: 'give both narrowLight and narrowDark, or neither' }),
});

// ---- Diagram data for the still path (fallback, reduced motion): nodes and groups chained in
// data-flow order. Labels are per locale. ----

const diagramNode = z.object({
  kind: z.literal('node'),
  title: z.string().min(1),
  sub: z.string().optional(),
  // The node the section is about: drawn with the accent border.
  key: z.boolean().default(false),
  // Small squares that each stand for one run (0 to 3).
  runs: z.number().int().min(0).max(3).default(0),
  // Names shown one after another under the title (all listed together with reduced motion).
  cycle: z.array(z.string().min(1)).min(2).max(4).optional(),
});

const diagramGroup = z.object({
  kind: z.literal('group'),
  label: z.string().optional(),
  direction: z.enum(['row', 'column']).default('row'),
  // true: edges join the items in order. false: items are stacked without edges.
  chain: z.boolean().default(true),
  framed: z.boolean().default(true),
  // Narrow screens. 'stack': items go top to bottom. 'beside': the last item (the chain's target)
  // lines up with the main chain and the others sit beside it with their edge pointing into it.
  narrow: z.enum(['stack', 'beside']).default('stack'),
  items: z.array(z.discriminatedUnion('kind', [
    diagramNode,
    z.object({
      kind: z.literal('group'),
      label: z.string().optional(),
      direction: z.enum(['row', 'column']).default('column'),
      chain: z.boolean().default(false),
      framed: z.boolean().default(false),
      narrow: z.enum(['stack', 'beside']).default('stack'),
      items: z.array(diagramNode).min(1),
    }),
  ])).min(1),
});

const diagram = z.object({
  // Text alternative of the whole diagram (role="img").
  label: z.string().min(1),
  // One-line legend under the diagram.
  note: z.string().optional(),
  // The main chain, joined by edges from first to last.
  items: z.array(z.discriminatedUnion('kind', [diagramNode, diagramGroup])).min(1),
});

// ---- Sections: one file per scene, `kind` picks the component. ----
// Structure A "Stage" (docs/adr/0005-stage-structure.md): every scene plays on one persistent
// screen (`stage`), its copy arrives as a caption plate, and its chapter name runs in the scrubber.

const sections = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/sections', generateId: byPath }),
  schema: z.discriminatedUnion('kind', [
    z.object({
      kind: z.literal('scene'),
      // Becomes the section's id (the URL fragment) and the scene's CSS name.
      anchor: z.string().regex(/^[a-z][a-z0-9-]*$/),
      // Name in the chapter scrubber at the top.
      chapter: z.string().min(1),
      // Heading of the caption plate (h1 for the first scene, h2 for the others).
      title: z.string().min(1),
      // Scroll length of the scene, in viewport heights.
      length: z.number().min(0.8).max(4),
      ctas: z.array(cta).default([]),
      // Small print under the body, with an optional link at its end.
      fine: z.object({ text: z.string().min(1), link: link.optional() }).optional(),
      // Shell lines shown as one copyable block, in order.
      commands: z.array(z.string().min(1)).max(6).default([]),
      // One plain line under the block.
      commandsNote: z.string().optional(),
      stage,
      // What the fallback and reduced-motion paths show; a scene without it shows its diagram or
      // only the caption plate.
      still: still.optional(),
      diagram: diagram.optional(),
    }),
  ]),
});

const pages = defineCollection({
  loader: glob({ pattern: '**/*.yaml', base: './src/content/pages', generateId: byPath }),
  schema: z.object({
    // '' for the home page; otherwise the URL segment ('build', 'models').
    slug: z.string().regex(/^([a-z0-9-]+(\/[a-z0-9-]+)*)?$/),
    title: z.string().min(1),
    description: z.string().min(1),
    // Nav order when there are several pages.
    order: z.number().default(0),
    // The page, top to bottom. Reorder, add or remove sections here.
    sections: z.array(reference('sections')).min(1),
  }),
});

const site = defineCollection({
  loader: glob({ pattern: '**/*.yaml', base: './src/content/site', generateId: byPath }),
  schema: z.object({
    name: z.string().min(1),
    shortName: z.string().min(1),
    // Address shown in the bar above the stage screen.
    screenUrl: z.string().min(1),
    install: link,
    footer: z.object({
      links: z.array(link),
      note: z.string().optional(),
    }),
  }),
});

const ui = defineCollection({
  loader: glob({ pattern: '**/*.yaml', base: './src/content/ui', generateId: byPath }),
  schema: z.record(z.string(), z.string()),
});

export const collections = { sections, pages, site, ui, captures };
