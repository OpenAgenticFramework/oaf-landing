// Prop types for components, derived from the content contract. Type-only: components never
// import values from 'astro:content' (scripts/check-boundaries.mjs).
import type { CollectionEntry } from 'astro:content';
import type { Translate } from '../i18n/strings';
import type { Locale } from '../i18n/config';

export type SectionData = CollectionEntry<'sections'>['data'];
export type SectionKind = SectionData['kind'];
export type SectionOf<K extends SectionKind> = Extract<SectionData, { kind: K }>;
export type DiagramData = NonNullable<SectionOf<'scene'>['diagram']>;
export type SiteData = CollectionEntry<'site'>['data'];

/**
 * One capture file as optimised WebP URLs: `base` for most screens and `large` for dense or wide
 * screens, when the source has more pixels than the base (StageStyles.astro picks one with media
 * queries, so only one is downloaded).
 */
export interface CaptureFile {
  base: string;
  large?: string;
  /** Pixel widths of the two files (the stage caps camera zooms by them). */
  width: number;
  largeWidth?: number;
}

/** A capture as the page uses it: optimised image files and its alt text. */
export interface CaptureView {
  id: string;
  alt: string;
  light: CaptureFile;
  dark: CaptureFile;
  narrowLight?: CaptureFile;
  narrowDark?: CaptureFile;
}

/** One entry of the chapter scrubber. */
export interface Chapter {
  anchor: string;
  name: string;
  length: number;
}

/** What every section component receives. The section body arrives in the default slot. */
export interface SectionProps<K extends SectionKind> {
  data: SectionOf<K>;
  locale: Locale;
  t: Translate;
  /** First section of the page (its title is the page's h1). */
  lead: boolean;
  /** Last section of the page. */
  last: boolean;
  /** Every capture of the page, by id. */
  captures: ReadonlyMap<string, CaptureView>;
}
