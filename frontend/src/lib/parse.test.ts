import { parseAmount, parseDate } from './parse';

describe('parseAmount', () => {
  test.each([
    ['12500', 1_250_000],
    ['12,500', 1_250_000],
    ['12 500', 1_250_000],
    ['$12,500.50', 1_250_050],
    ['12500.5', 1_250_050],
    ['12500,5', 1_250_050],
    ['12500,50', 1_250_050],
    ['12 500,50', 1_250_050],
    ['12 500.50', 1_250_050],
    ['  $ 1,000,000 ', 100_000_000],
    ['0', 0],
    ['1,250', 125_000],
  ])('reads %s', (text, cents) => {
    expect(parseAmount(text)).toBe(cents);
  });

  test.each(['', 'abc', '12a', '12.505', '12,5,0', '-5', '$', '1.2.3'])('rejects "%s"', (text) => {
    expect(parseAmount(text)).toBeUndefined();
  });
});

describe('parseDate', () => {
  test.each([
    ['2026/12/15', '2026-12-15'],
    ['2026-12-15', '2026-12-15'],
    ['2026/1/5', '2026-01-05'],
    [' 2028/02/29 ', '2028-02-29'],
  ])('reads %s', (text, iso) => {
    expect(parseDate(text)).toBe(iso);
  });

  test.each(['2026/02/30', '2027/02/29', '2026/13/01', '2026/00/10', '15/12/2026', 'tomorrow', ''])(
    'rejects "%s"',
    (text) => {
      expect(parseDate(text)).toBeUndefined();
    },
  );
});
