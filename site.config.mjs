// Where the site is published. Single source for astro.config.mjs, the scripts and the
// Playwright config. LANDING_BASE overrides the base path, e.g. LANDING_BASE=/ for a local preview
// at the server root.
export const site = 'https://openagenticframework.github.io';
const raw = process.env.LANDING_BASE ?? '/oaf-landing/';
/** Base path with a leading and a trailing slash ('/' or '/oaf-landing/'). */
export const base = `/${raw.replace(/^\/+|\/+$/g, '')}/`.replace(/^\/\/$/, '/');
