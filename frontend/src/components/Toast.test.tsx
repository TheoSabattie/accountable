import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { ToastProvider, useToast } from './Toast';

function Trigger({ message, kind }: { message: string; kind?: 'success' | 'error' }) {
  const toast = useToast();
  return (
    <button type="button" onClick={() => toast(message, kind)}>
      {`show ${message}`}
    </button>
  );
}

function setup() {
  render(
    <ToastProvider>
      <Trigger message="Saved" />
      <Trigger message="Failed" kind="error" />
    </ToastProvider>,
  );
  return (message: string) =>
    fireEvent.click(screen.getByRole('button', { name: `show ${message}` }));
}

const toasts = () => screen.getByRole('status');

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

test('a success toast goes away after 5 seconds', () => {
  const show = setup();
  show('Saved');
  expect(toasts()).toHaveTextContent('Saved');
  act(() => vi.advanceTimersByTime(4900));
  expect(toasts()).toHaveTextContent('Saved');
  act(() => vi.advanceTimersByTime(200));
  expect(toasts()).not.toHaveTextContent('Saved');
});

test('an error toast stays 7 seconds', () => {
  const show = setup();
  show('Failed');
  act(() => vi.advanceTimersByTime(6900));
  expect(toasts()).toHaveTextContent('Failed');
  act(() => vi.advanceTimersByTime(200));
  expect(toasts()).not.toHaveTextContent('Failed');
});

test('the close button dismisses a toast at once', () => {
  const show = setup();
  show('Saved');
  show('Failed');
  const [first] = within(toasts()).getAllByRole('button', { name: 'Close' });
  fireEvent.click(first);
  expect(toasts()).not.toHaveTextContent('Saved');
  expect(toasts()).toHaveTextContent('Failed');
});

test('at most four toasts show, the oldest going first', () => {
  const show = setup();
  show('Failed');
  for (let i = 0; i < 4; i++) show('Saved');
  expect(within(toasts()).getAllByRole('button', { name: 'Close' })).toHaveLength(4);
  expect(toasts()).not.toHaveTextContent('Failed');
});

test('without a provider, showing a toast does nothing', () => {
  render(<Trigger message="Lost" />);
  fireEvent.click(screen.getByRole('button', { name: 'show Lost' }));
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});
