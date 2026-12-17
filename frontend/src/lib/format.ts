/**
 * Dates and amounts, formatted the same way everywhere (spec §7).
 * Dates are always YYYY/MM/DD; number formats come from the language.
 */
import { numberFormat, t, tn, type MessageKey } from '../i18n';

const pad = (n: number) => String(n).padStart(2, '0');

/** A local calendar date as an ISO date: 2026-12-15. */
export function isoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Today's date on this computer, as an ISO date. */
export function todayIso(): string {
  return isoDate(new Date());
}

/** `2026-12-15` → `2026/12/15`. Empty for no date. */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${y}/${m}/${d}`;
}

/** A UTC timestamp shown in local time: `2026/12/15 14:30` (24-hour). */
export function formatDateTime(timestamp: string): string {
  const date = new Date(timestamp);
  return `${formatDate(isoDate(date))} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** `2026-12` → `2026/12`. */
export function formatMonth(month: string): string {
  return month.replace('-', '/');
}

/** The month's short name: `2026-12` → `Dec`. */
export function monthShort(month: string): string {
  return t(`month.${Number(month.slice(5, 7))}` as MessageKey);
}

/** The month's full name: `2026-11` → `November`. */
export function monthLong(month: string): string {
  return t(`monthLong.${Number(month.slice(5, 7))}` as MessageKey);
}

/** The day of the week of an ISO date: `2026-12-15` → `Tuesday`. */
export function weekday(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return t(`weekday.${new Date(y, m - 1, d).getDay()}` as MessageKey);
}

function group(integer: string, separator: string): string {
  return integer.replace(/\B(?=(\d{3})+(?!\d))/g, separator);
}

function withSymbol(number: string, negative: boolean): string {
  const f = numberFormat();
  const text =
    f.symbolPosition === 'before'
      ? `${f.currencySymbol}${number}`
      : `${number} ${f.currencySymbol}`;
  return negative ? `-${text}` : text;
}

/** Cents → `$12,500`, or `$12,500.50` when there are cents. */
export function formatMoney(cents: number): string {
  const f = numberFormat();
  const negative = cents < 0;
  const abs = Math.abs(Math.round(cents));
  const dollars = group(String(Math.floor(abs / 100)), f.thousands);
  const rest = abs % 100;
  return withSymbol(rest ? `${dollars}${f.decimal}${pad(rest)}` : dollars, negative);
}

/** A signed change: `+$7,800` or `-$7,800`. */
export function formatMoneyChange(cents: number): string {
  return cents >= 0 ? `+${formatMoney(cents)}` : formatMoney(cents);
}

/** Short amounts for charts: `$800`, `$4.2k`, `$50k`, `$1.2M`. */
export function formatMoneyShort(cents: number): string {
  const f = numberFormat();
  const dollars = Math.abs(cents) / 100;
  const negative = cents < 0;
  const short = (value: number, suffix: string) => {
    const rounded = Math.round(value * 10) / 10;
    const text = Number.isInteger(rounded)
      ? String(rounded)
      : rounded.toFixed(1).replace('.', f.decimal);
    return withSymbol(`${text}${suffix}`, negative);
  };
  if (dollars >= 1_000_000) return short(dollars / 1_000_000, 'M');
  if (dollars >= 1_000) return short(dollars / 1_000, 'k');
  return withSymbol(String(Math.round(dollars)), negative);
}

/** `40` → `40%`. */
export function formatPercent(value: number): string {
  return `${Math.round(value)}%`;
}

/** An amount as typed in a form, without the currency: `12,500` or `12,500.50`. */
export function formatAmountInput(cents: number): string {
  const f = numberFormat();
  const dollars = group(String(Math.floor(cents / 100)), f.thousands);
  const rest = cents % 100;
  return rest ? `${dollars}${f.decimal}${pad(rest)}` : dollars;
}

/** "2 hours ago", then the date after 7 days; a moment still to come shows its date. */
export function formatRelative(timestamp: string, now: Date = new Date()): string {
  const then = new Date(timestamp);
  const minutes = Math.floor((now.getTime() - then.getTime()) / 60_000);
  // More than a minute ahead (not just a clock a few seconds off).
  if (now.getTime() - then.getTime() < -60_000) return formatDate(isoDate(then));
  if (minutes < 1) return t('relative.now');
  if (minutes < 60) return tn('relative.minutes', minutes);
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return tn('relative.hours', hours);
  const days = Math.floor(hours / 24);
  if (days < 7) return tn('relative.days', days);
  return formatDate(isoDate(then));
}
