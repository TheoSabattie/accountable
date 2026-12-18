import { en, type MessageKey, type Messages } from './en';
import { numberFormats, type NumberFormat } from './formats';

export type { MessageKey };

type Params = Record<string, string | number>;

/** The current language. Only English exists in the MVP. */
export const language = 'en';
const messages: Record<string, string> = en;

function fill(text: string, params?: Params): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

/** The text for a key in the current language, with `{name}` parameters filled in. */
export function t(key: MessageKey, params?: Params): string {
  return fill(messages[key] ?? key, params);
}

type PluralKey = {
  [K in keyof Messages]: K extends `${infer Base}.one` ? Base : never;
}[keyof Messages];

/** Picks the `.one` or `.other` form of a key from a count. */
export function tn(key: PluralKey, count: number, params?: Params): string {
  const form = new Intl.PluralRules(language).select(count) === 'one' ? 'one' : 'other';
  return t(`${key}.${form}` as MessageKey, { count, ...params });
}

export function numberFormat(): NumberFormat {
  return numberFormats[language];
}

export const stageLabel = (code: string) => t(`stage.${code}` as MessageKey);
export const statusLabel = (code: string) => t(`status.${code}` as MessageKey);
export const activityTypeLabel = (code: string) => t(`activityType.${code}` as MessageKey);
export const errorText = (code: string) =>
  `error.${code}` in messages ? t(`error.${code}` as MessageKey) : t('error.invalid');
