/** Lenient reading of what people type (concern 4). */
import { numberFormat } from '../i18n';

// \s includes the no-break spaces (U+00A0, U+202F) that formatted numbers use.
const SPACES = /\s/g;

/**
 * Reads an amount and returns it in cents, or `undefined` if it isn't one.
 *
 * Ignores spaces, the currency symbol and the thousands separator; accepts
 * the decimal separator with at most two decimals. In English, a comma
 * followed by one or two digits at the end (`12500,5`) is read as decimals.
 */
export function parseAmount(text: string): number | undefined {
  const f = numberFormat();
  let s = text.replace(SPACES, '').split(f.currencySymbol).join('');
  if (s === '') return undefined;
  const otherDecimal = f.decimal === '.' ? ',' : '.';
  if (new RegExp(`^\\d+\\${otherDecimal}\\d{1,2}$`).test(s)) {
    s = s.replace(otherDecimal, '.');
  } else {
    const [integer, ...rest] = s.split(f.decimal);
    // Thousands separators, if any, must split the number in groups of three.
    const thousands = new RegExp(`^\\d{1,3}(\\${f.thousands}\\d{3})+$`);
    if (integer.includes(f.thousands) && !thousands.test(integer)) return undefined;
    s = [integer.split(f.thousands).join(''), ...rest].join('.');
  }
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(s);
  if (!match) return undefined;
  const cents = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return Number.isSafeInteger(cents) ? cents : undefined;
}

/**
 * Reads a date typed as YYYY/MM/DD (or YYYY-MM-DD) and returns the ISO date,
 * or `undefined` if it isn't a real date.
 */
export function parseDate(text: string): string | undefined {
  const match = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(text.trim());
  if (!match) return undefined;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return undefined;
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
