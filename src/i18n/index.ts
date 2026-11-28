import { it, type Dictionary } from './it';
import { en } from './en';

export const LOCALES = ['it', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'it';

const dictionaries: Record<Locale, Dictionary> = { it, en };
export const getDictionary = (locale: Locale): Dictionary => dictionaries[locale];

/** Path of the home page in a given locale, including the site's base path (the default locale has no prefix). */
export const homePath = (locale: Locale) => {
  const base = import.meta.env.BASE_URL.replace(/\/+$/, '');
  return locale === DEFAULT_LOCALE ? `${base}/` : `${base}/${locale}/`;
};

/** Replace {placeholders} in a translated string. */
export const format = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, key) => String(values[key] ?? `{${key}}`));
