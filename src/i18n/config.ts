import { locales as configured, defaultLocale as configuredDefault } from '../../i18n.config.mjs';

export type Locale = string;

export const locales: readonly Locale[] = configured;
export const defaultLocale: Locale = configuredDefault;

export function isLocale(value: string | undefined): value is Locale {
  return value !== undefined && locales.includes(value);
}
