import '@testing-library/jest-dom/vitest';
import { queryClient } from '../lib/api';

// jsdom has no layout, so scrolling does nothing.
Element.prototype.scrollIntoView = () => {};
window.scrollTo = () => {};

// Nor does it measure: charts get a fixed size instead.
globalThis.ResizeObserver = class {
  constructor(private callback: ResizeObserverCallback) {}
  observe(target: Element) {
    const size = { width: 800, height: 400 };
    this.callback(
      [{ target, contentRect: { ...size, top: 0, left: 0 } } as unknown as ResizeObserverEntry],
      this as unknown as ResizeObserver,
    );
  }
  unobserve() {}
  disconnect() {}
};

// The app's query cache is shared: each test starts with an empty one and no retries.
// Each test also starts in light mode, with nothing saved.
beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  queryClient.clear();
  queryClient.setDefaultOptions({ queries: { retry: false, refetchOnWindowFocus: false } });
});
