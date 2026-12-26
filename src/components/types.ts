// Prop types for components, derived from the content contract. Type-only: components never
// import values from 'astro:content' (scripts/check-boundaries.mjs).
import type { CollectionEntry } from 'astro:content';

export type SectionData = CollectionEntry<'sections'>['data'];
export type SectionKind = SectionData['kind'];
export type SectionOf<K extends SectionKind> = Extract<SectionData, { kind: K }>;
export type DiagramData = NonNullable<SectionOf<'scene'>['diagram']>;
export type SiteData = CollectionEntry<'site'>['data'];

/**
 * One capture file as optimised WebP URLs: `base` for most screens and `large` for dense or wide
 * screens, when the source has more pixels than the base.
 */
export interface CaptureFile {
  base: string;
  large?: string;
  /** Pixel widths of the two files. */
  width: number;
  largeWidth?: number;
}

/** A capture as the page uses it: optimised image files and its alt text. */
export interface CaptureView {
  id: string;
  alt: string;
  /** Desktop files; empty for captures no chapter picture shows (no file is made for them). */
  light: CaptureFile;
  dark: CaptureFile;
}

/** One chapter of the page, as the bar and the chapters menu list it. */
export interface Chapter {
  anchor: string;
  name: string;
}
