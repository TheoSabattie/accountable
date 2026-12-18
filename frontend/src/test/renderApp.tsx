import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';
import { fakeApi, type FakeRequest } from './fakeApi';
import { meta } from './fixtures';

/**
 * Renders the whole app at `url`, against a fake backend with these routes
 * (`GET /meta` is there by default). Returns the requests made and a user.
 */
export function renderApp(url: string, routes: Record<string, unknown> = {}) {
  const requests: FakeRequest[] = fakeApi({ 'GET /meta': meta, ...routes });
  window.history.pushState({}, '', url);
  const user = userEvent.setup();
  render(<App />);
  return { requests, user };
}
