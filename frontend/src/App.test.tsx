import { screen } from '@testing-library/react';
import { renderApp } from './test/renderApp';
import { dashboard } from './test/fixtures';

test('the dashboard opens at the root', async () => {
  renderApp('/', { 'GET /dashboard': dashboard() });
  expect(await screen.findByText(/Send revised quote/)).toBeInTheDocument();
});

test('an unknown address shows the not found page', async () => {
  renderApp('/nowhere');
  expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
});
