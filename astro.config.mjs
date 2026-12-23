// @ts-check
import { defineConfig } from 'astro/config';
import { locales, defaultLocale } from './i18n.config.mjs';
import { site, base } from './site.config.mjs';

export default defineConfig({
  // Published at https://openagenticframework.github.io/oaf-landing/ (site.config.mjs). Every
  // internal link and asset path goes through the base, so LANDING_BASE=/ builds for a server root.
  site,
  base,
  output: 'static',
  i18n: {
    locales,
    defaultLocale,
    routing: { prefixDefaultLocale: false },
  },
  // No client router, no integrations, no analytics.
});
