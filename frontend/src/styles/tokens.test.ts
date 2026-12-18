/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

// Read from disk: the tests run with `css: false`, which empties CSS imports.
const SRC = join(__dirname, '..');
const tokensCss = readFileSync(join(__dirname, 'tokens.css'), 'utf8');

type Mode = 'light' | 'dark';
type Rgba = [number, number, number, number];

const DARK_SELECTOR = ":root[data-theme='dark']";

/** The `--name: value` declarations of every block with this selector. */
function declarations(selector: string): Map<string, string> {
  const css = tokensCss.replace(/\/\*[\s\S]*?\*\//g, '');
  const found = new Map<string, string>();
  for (const [, blockSelector, body] of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    if (blockSelector.trim() !== selector) continue;
    for (const [, name, value] of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
      found.set(name, value.trim().replace(/\s+/g, ' '));
    }
  }
  return found;
}

const light = declarations(':root');
const darkOnly = declarations(DARK_SELECTOR);
const tokens: Record<Mode, Map<string, string>> = {
  light,
  dark: new Map([...light, ...darkOnly]),
};

/** A token's value with every `var(--x)` replaced, as the browser would in this mode. */
function resolve(mode: Mode, name: string): string {
  const value = tokens[mode].get(name);
  if (value === undefined) throw new Error(`${name} is not defined`);
  return value.replace(/var\((--[\w-]+)\)/g, (_, inner: string) => resolve(mode, inner));
}

function parseColor(value: string): Rgba {
  const hex = value.match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  const rgb = value.match(/^rgba?\(([^)]+)\)$/);
  if (rgb) {
    const [r, g, b, a = 1] = rgb[1].split(',').map(Number);
    return [r, g, b, a];
  }
  throw new Error(`Not a color: ${value}`);
}

/** The color seen when `top`, maybe see-through, lies on an opaque `bottom`. */
function over(top: Rgba, bottom: Rgba): Rgba {
  const [r, g, b, a] = top;
  return [r * a + bottom[0] * (1 - a), g * a + bottom[1] * (1 - a), b * a + bottom[2] * (1 - a), 1];
}

function luminance([r, g, b]: Rgba): number {
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** The WCAG contrast ratio of a token on another, in this mode. */
function contrast(mode: Mode, foreground: string, background: string): number {
  const back = parseColor(resolve(mode, background));
  const front = over(parseColor(resolve(mode, foreground)), back);
  const [lighter, darker] = [luminance(front), luminance(back)].sort((x, y) => y - x);
  return (lighter + 0.05) / (darker + 0.05);
}

const MODES: Mode[] = ['light', 'dark'];
const OPEN_STAGES = ['new', 'qualified', 'proposal', 'negotiation'];
const STAGES = [...OPEN_STAGES, 'won', 'lost'];
const textTokens = [
  '--ink',
  '--ink-muted',
  ...[...light.keys()].filter((n) => n.endsWith('-text')),
];

/**
 * Pairs below AA that the owner chose to keep, each with the floor it must not
 * fall under. White on Cerulean and Raspberry is the brand's rule, in both modes;
 * the light ones are the look of mockup D, which this change keeps as it is.
 */
const EXCEPTIONS: { mode: Mode | 'both'; pair: [string, string]; floor: number }[] = [
  { mode: 'both', pair: ['--on-color', '--cerulean'], floor: 3 },
  { mode: 'both', pair: ['--on-color', '--raspberry'], floor: 3 },
  { mode: 'both', pair: ['--on-stage-negotiation', '--stage-negotiation'], floor: 3 },
  { mode: 'both', pair: ['--stage-negotiation-label', '--stage-negotiation'], floor: 3 },
  { mode: 'light', pair: ['--stage-new-label', '--stage-new'], floor: 2.5 },
  { mode: 'light', pair: ['--stage-qualified-label', '--stage-qualified'], floor: 2.5 },
  { mode: 'light', pair: ['--stage-proposal-label', '--stage-proposal'], floor: 2.5 },
  { mode: 'light', pair: ['--ink-muted', '--panel'], floor: 4 },
  { mode: 'light', pair: ['--ink-muted', '--page'], floor: 4 },
  { mode: 'light', pair: ['--axis-text', '--panel'], floor: 3.5 },
  { mode: 'light', pair: ['--axis-text', '--page'], floor: 3.5 },
  { mode: 'light', pair: ['--field-edge', '--panel'], floor: 1.4 },
  { mode: 'light', pair: ['--stage-lost', '--panel'], floor: 1.4 },
];

/** The ratio this pair must reach in this mode: AA, or its floor if it is an exception. */
function required(mode: Mode, foreground: string, background: string, aa: number): number {
  const exception = EXCEPTIONS.find(
    (e) =>
      (e.mode === mode || e.mode === 'both') &&
      e.pair[0] === foreground &&
      e.pair[1] === background,
  );
  return exception?.floor ?? aa;
}

describe.each(MODES)('contrast in %s mode', (mode) => {
  test.each(textTokens.flatMap((text) => ['--panel', '--page'].map((bg) => [text, bg])))(
    'text %s on %s reaches 4.5:1',
    (text, background) => {
      expect(contrast(mode, text, background)).toBeGreaterThanOrEqual(
        required(mode, text, background, 4.5),
      );
    },
  );

  test.each([
    ['--on-color', '--cerulean'],
    ['--on-color', '--raspberry'],
    ['--midnight', '--sea-green'],
    ...STAGES.map((stage) => [`--on-stage-${stage}`, `--stage-${stage}`]),
    ...OPEN_STAGES.map((stage) => [`--stage-${stage}-label`, `--stage-${stage}`]),
  ])('text %s on %s reaches 4.5:1', (text, background) => {
    expect(contrast(mode, text, background)).toBeGreaterThanOrEqual(
      required(mode, text, background, 4.5),
    );
  });

  test.each([
    ['--cerulean', '--panel'],
    ['--cerulean', '--page'],
    ['--field-edge', '--panel'],
    ['--stage-won', '--panel'],
    ['--stage-lost', '--panel'],
    ['--stage-won', '--stage-lost'],
  ])('interface color %s on %s reaches 3:1', (color, background) => {
    expect(contrast(mode, color, background)).toBeGreaterThanOrEqual(
      required(mode, color, background, 3),
    );
  });
});

test('dark mode gives every literal light color a dark value, and defines nothing else', () => {
  const isLiteralColor = (value: string) => /#|rgba?\(/.test(value);
  const literalInLight = [...light].filter(([, v]) => isLiteralColor(v)).map(([n]) => n);
  expect(literalInLight.filter((name) => !darkOnly.has(name))).toEqual([]);
  expect([...darkOnly.keys()].filter((name) => !light.has(name))).toEqual([]);
});

test('dark mode tells the browser, so scrollbars and form controls follow', () => {
  expect(tokensCss).toMatch(/:root\[data-theme='dark'\]\s*\{[^}]*color-scheme:\s*dark;/);
});

/** Every source file under src/, by path, except tests and tokens.css. */
function sources(): [string, string][] {
  return readdirSync(SRC, { recursive: true, encoding: 'utf8' })
    .filter((path) => /\.(css|ts|tsx)$/.test(path) && !/\.test\.tsx?$/.test(path))
    .filter((path) => path !== join('styles', 'tokens.css'))
    .map((path) => [path, readFileSync(join(SRC, path), 'utf8')]);
}

const HEX = '#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})\\b';
/** In CSS, a hex color in a declaration's value, not in a selector. */
const CSS_HEX = new RegExp(`:[^;{}]*${HEX}[^;{}]*[;}]`, 'i');
/** In code, a string that is a hex color, not a link to an anchor such as `to="#add"`. */
const CODE_HEX = new RegExp(`(?<!(?:href|to)=)['"\`]${HEX}['"\`]`, 'i');
const RGB = /rgba?\(/i;

function holdsColor(path: string, text: string): boolean {
  return RGB.test(text) || (path.endsWith('.css') ? CSS_HEX : CODE_HEX).test(text);
}

test('the color scan finds colors, and not anchors or selectors', () => {
  expect(holdsColor('a.css', '.x { color: #fff; }')).toBe(true);
  expect(holdsColor('a.css', '.x { box-shadow: 0 1px #073b4c }')).toBe(true);
  expect(holdsColor('a.css', '#add .x { color: var(--ink); }')).toBe(false);
  expect(holdsColor('a.tsx', "const INK = '#073B4C';")).toBe(true);
  expect(holdsColor('a.tsx', '<a href="#add">')).toBe(false);
  expect(holdsColor('a.tsx', '<Link to="#add">')).toBe(false);
  expect(holdsColor('a.tsx', "fill='rgba(0,0,0,.5)'")).toBe(true);
});

test('no file but tokens.css holds a color of its own', () => {
  const files = sources();
  expect(files.map(([path]) => path)).toEqual(
    expect.arrayContaining([
      join('styles', 'pages.css'),
      join('pages', 'dashboard', 'RevenueChart.tsx'),
    ]),
  );
  const withColors = files
    .filter(([path, text]) => holdsColor(path, text))
    .map(([path]) => relative(SRC, join(SRC, path)));
  expect(withColors).toEqual([]);
});
