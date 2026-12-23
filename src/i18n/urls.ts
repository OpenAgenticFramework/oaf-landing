import { getRelativeLocaleUrl } from 'astro:i18n';
import type { Locale } from './config';

/** URL of a site page for a locale. `path` is the page slug ('' for home). */
export function localeUrl(locale: Locale, path = ''): string {
  return getRelativeLocaleUrl(locale, path);
}

/**
 * Resolve a link written in content:
 * - '#anchor' and absolute URLs (https:, mailto:) are kept as written;
 * - '/slug' or '/slug#anchor' becomes the same page in the current locale.
 */
export function resolveHref(locale: Locale, href: string): string {
  if (href.startsWith('#') || /^[a-z][a-z0-9+.-]*:/i.test(href)) return href;
  const [path, hash] = href.replace(/^\//, '').split('#');
  const base = localeUrl(locale, path ?? '');
  return hash ? `${base}#${hash}` : base;
}

export function isExternal(href: string): boolean {
  return /^https?:\/\//i.test(href);
}
