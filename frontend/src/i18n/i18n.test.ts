import { en } from './en';
import {
  activityTypeLabel,
  errorText,
  numberFormat,
  stageLabel,
  statusLabel,
  t,
  tn,
  type MessageKey,
} from '.';
import { ACTIVITY_TYPES, STAGES, STATUSES } from '../lib/types';

const sources = import.meta.glob('../**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const keys = new Set(Object.keys(en));

test('every key passed to t() exists in en.ts', () => {
  const missing: string[] = [];
  for (const [file, source] of Object.entries(sources)) {
    if (file.includes('.test.')) continue;
    for (const match of source.matchAll(/\bt\(\s*'([^']+)'/g)) {
      if (!keys.has(match[1])) missing.push(`${file}: ${match[1]}`);
    }
    for (const match of source.matchAll(/\btn\(\s*'([^']+)'/g)) {
      for (const form of ['one', 'other']) {
        if (!keys.has(`${match[1]}.${form}`)) missing.push(`${file}: ${match[1]}.${form}`);
      }
    }
  }
  expect(missing).toEqual([]);
});

test('every stage, status and activity type has a label', () => {
  for (const code of STAGES) expect(stageLabel(code)).not.toBe(`stage.${code}`);
  for (const code of STATUSES) expect(statusLabel(code)).not.toBe(`status.${code}`);
  for (const code of ACTIVITY_TYPES)
    expect(activityTypeLabel(code)).not.toBe(`activityType.${code}`);
});

test('every key built at run time exists in en.ts', () => {
  // Keys put together from a code or a number, which the test above can't read.
  const built = [
    ...ACTIVITY_TYPES.map((code) => `activityTypeInText.${code}`),
    ...Array.from({ length: 12 }, (_, i) => `month.${i + 1}`),
    ...Array.from({ length: 12 }, (_, i) => `monthLong.${i + 1}`),
    ...Array.from({ length: 7 }, (_, i) => `weekday.${i}`),
    ...['all', ...STATUSES].map((value) => `contacts.filter.${value}`),
  ];
  expect(built.filter((key) => !keys.has(key))).toEqual([]);
});

test('parameters and plurals', () => {
  expect(t('common.deleted', { name: 'Acme Corp' })).toBe('Acme Corp deleted');
  expect(tn('n.deals', 1)).toBe('1 deal');
  expect(tn('n.deals', 3)).toBe('3 deals');
});

test('components hold no English sentences', () => {
  // A rough check: text between JSX tags that starts with a capital letter
  // and has a space is probably a literal that belongs in en.ts.
  const offenders: string[] = [];
  for (const [file, source] of Object.entries(sources)) {
    if (!file.endsWith('.tsx') || file.includes('.test.')) continue;
    for (const match of source.matchAll(/>\s*([A-Z][a-z]+ [a-z][^<>{}]*)</g)) {
      offenders.push(`${file}: ${match[1]}`);
    }
  }
  expect(offenders).toEqual([]);
});

test('a missing key or parameter shows as is', () => {
  expect(t('no.such.key' as MessageKey)).toBe('no.such.key');
  expect(t('common.deleted')).toBe('{name} deleted');
  expect(t('common.deleted', { other: 'x' })).toBe('{name} deleted');
});

test('error codes read as sentences, unknown ones as invalid', () => {
  expect(errorText('required')).toBe('Required');
  expect(errorText('made_up')).toBe('This value is not valid.');
});

test('the number format follows the language', () => {
  expect(numberFormat()).toMatchObject({ currencySymbol: '$', decimal: '.' });
});
