/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, renderHook } from '@testing-library/react';
import { MODE_STORAGE_KEY, applyMode, readSavedMode, useMode } from './mode';

const theme = () => document.documentElement.dataset.theme;

afterEach(() => vi.restoreAllMocks());

test('with nothing saved, the mode is light', () => {
  expect(readSavedMode()).toBe('light');
});

test('with dark saved the mode is dark, and any other value gives light', () => {
  localStorage.setItem(MODE_STORAGE_KEY, 'dark');
  expect(readSavedMode()).toBe('dark');
  localStorage.setItem(MODE_STORAGE_KEY, 'purple');
  expect(readSavedMode()).toBe('light');
});

test('if storage cannot be read, the mode is light', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked');
  });
  expect(readSavedMode()).toBe('light');
});

test('if storage cannot be written, toggling still changes the mode', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked');
  });
  const { result } = renderHook(() => useMode());
  act(() => result.current.toggleMode());
  expect(result.current.mode).toBe('dark');
  expect(theme()).toBe('dark');
});

test('toggling switches, shows and saves the mode, both ways', () => {
  const { result } = renderHook(() => useMode());
  expect(result.current.mode).toBe('light');
  act(() => result.current.toggleMode());
  expect([result.current.mode, theme(), localStorage.getItem(MODE_STORAGE_KEY)]).toEqual([
    'dark',
    'dark',
    'dark',
  ]);
  act(() => result.current.toggleMode());
  expect([result.current.mode, theme(), localStorage.getItem(MODE_STORAGE_KEY)]).toEqual([
    'light',
    undefined,
    'light',
  ]);
});

test('applyMode sets data-theme on <html> for dark and removes it for light', () => {
  applyMode('dark');
  expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  applyMode('light');
  expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
});

describe('the script in index.html, which sets the mode before the first paint', () => {
  const html = readFileSync(join(__dirname, '..', '..', 'index.html'), 'utf8');
  const script = html.match(/<script>([\s\S]*?)<\/script>/)![1];
  const run = () => new Function(script)();

  test('uses the same storage key as mode.ts', () => {
    expect(script).toContain(`'${MODE_STORAGE_KEY}'`);
  });

  test('sets dark mode when dark is saved, and nothing otherwise', () => {
    run();
    expect(theme()).toBeUndefined();
    localStorage.setItem(MODE_STORAGE_KEY, 'dark');
    run();
    expect(theme()).toBe('dark');
  });

  test('stays light when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(run).not.toThrow();
    expect(theme()).toBeUndefined();
  });
});
