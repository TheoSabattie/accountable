import '@testing-library/jest-dom/vitest';

// jsdom has no layout, so scrolling does nothing.
Element.prototype.scrollIntoView = () => {};
