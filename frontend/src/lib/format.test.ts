import {
  formatAmountInput,
  formatDate,
  formatDateTime,
  formatMoney,
  formatMoneyChange,
  formatMoneyShort,
  formatPercent,
  formatRelative,
  formatMonth,
  isoDate,
  monthLong,
  monthShort,
  todayIso,
  weekday,
} from './format';
import { numberFormats } from '../i18n/formats';

describe('dates', () => {
  test('ISO date to YYYY/MM/DD', () => {
    expect(formatDate('2026-12-15')).toBe('2026/12/15');
    expect(formatDate('2027-01-05')).toBe('2027/01/05');
    expect(formatDate(null)).toBe('');
  });

  test('date and time in 24-hour local time', () => {
    const local = new Date(2026, 11, 15, 14, 30);
    expect(formatDateTime(local.toISOString())).toBe('2026/12/15 14:30');
    const morning = new Date(2026, 0, 2, 9, 5);
    expect(formatDateTime(morning.toISOString())).toBe('2026/01/02 09:05');
  });

  test('months and weekdays', () => {
    expect(formatMonth('2026-12')).toBe('2026/12');
    expect(monthShort('2026-01')).toBe('Jan');
    expect(weekday('2026-12-15')).toBe('Tuesday');
  });

  test('relative times', () => {
    const now = new Date('2026-12-15T12:00:00Z');
    expect(formatRelative('2026-12-15T11:59:40Z', now)).toBe('just now');
    expect(formatRelative('2026-12-15T12:00:20Z', now)).toBe('just now');
    expect(formatRelative('2026-12-16T12:00:00Z', now)).toBe('2026/12/16');
    expect(formatRelative('2026-12-15T11:59:00Z', now)).toBe('1 minute ago');
    expect(formatRelative('2026-12-15T10:00:00Z', now)).toBe('2 hours ago');
    expect(formatRelative('2026-12-14T11:00:00Z', now)).toBe('1 day ago');
    expect(formatRelative('2026-12-09T12:00:00Z', now)).toBe('6 days ago');
    expect(formatRelative('2026-12-01T12:00:00Z', now)).toBe('2026/12/01');
  });
});

describe('money', () => {
  test('whole amounts show no decimals', () => {
    expect(formatMoney(1_250_000)).toBe('$12,500');
    expect(formatMoney(0)).toBe('$0');
    expect(formatMoney(123_456_789_00)).toBe('$123,456,789');
  });

  test('amounts with cents show two decimals', () => {
    expect(formatMoney(1_250_050)).toBe('$12,500.50');
    expect(formatMoney(5)).toBe('$0.05');
  });

  test('changes are signed', () => {
    expect(formatMoneyChange(780_000)).toBe('+$7,800');
    expect(formatMoneyChange(-780_000)).toBe('-$7,800');
  });

  test('short amounts for chart axes', () => {
    expect(formatMoneyShort(0)).toBe('$0');
    expect(formatMoneyShort(80_000)).toBe('$800');
    expect(formatMoneyShort(420_000)).toBe('$4.2k');
    expect(formatMoneyShort(5_000_000)).toBe('$50k');
    expect(formatMoneyShort(11_250_000)).toBe('$112.5k');
    expect(formatMoneyShort(120_000_000)).toBe('$1.2M');
  });

  test('percentages', () => {
    expect(formatPercent(40)).toBe('40%');
    expect(formatPercent(73.6)).toBe('74%');
  });
});

describe('more formats', () => {
  test('long month names and today', () => {
    expect(monthLong('2026-11')).toBe('November');
    expect(todayIso()).toBe(isoDate(new Date()));
    expect(isoDate(new Date(2027, 0, 5))).toBe('2027-01-05');
  });

  test('relative times in the plural', () => {
    const now = new Date('2026-12-15T12:00:00Z');
    expect(formatRelative('2026-12-15T11:55:00Z', now)).toBe('5 minutes ago');
    expect(formatRelative('2026-12-15T11:00:00Z', now)).toBe('1 hour ago');
    expect(formatRelative('2026-12-12T12:00:00Z', now)).toBe('3 days ago');
  });

  test('negative amounts', () => {
    expect(formatMoney(-1_250_050)).toBe('-$12,500.50');
    expect(formatMoneyShort(-420_000)).toBe('-$4.2k');
    expect(formatMoneyShort(-5_000)).toBe('-$50');
  });

  test('amounts as typed in a form', () => {
    expect(formatAmountInput(1_250_000)).toBe('12,500');
    expect(formatAmountInput(1_250_005)).toBe('12,500.05');
  });

  test('a language with the symbol after and a decimal comma', () => {
    const english = numberFormats.en;
    numberFormats.en = {
      currencySymbol: '€',
      symbolPosition: 'after',
      thousands: ' ',
      decimal: ',',
    };
    try {
      expect(formatMoney(1_250_050)).toBe('12 500,50 €');
      expect(formatMoney(-100)).toBe('-1 €');
      expect(formatMoneyShort(420_000)).toBe('4,2k €');
      expect(formatAmountInput(1_250_050)).toBe('12 500,50');
    } finally {
      numberFormats.en = english;
    }
  });
});
