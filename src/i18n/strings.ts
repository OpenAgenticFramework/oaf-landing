// UI string lookup. The dictionary comes from the `ui` collection; this module only formats.
export type UiStrings = Record<string, string>;
export type Translate = (key: string, vars?: Record<string, string | number>) => string;

export function makeT(dict: UiStrings): Translate {
  return (key, vars) => {
    const template = dict[key];
    if (template === undefined) {
      // Fail the build: a missing key is a content error, never a silent English fallback.
      throw new Error(`Missing UI string "${key}"`);
    }
    if (!vars) return template;
    return template.replace(/\{(\w+)\}/g, (match, name: string) =>
      name in vars ? String(vars[name]) : match,
    );
  };
}
