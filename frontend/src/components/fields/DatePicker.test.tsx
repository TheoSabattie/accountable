import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DatePicker } from './DatePicker';

// Stands for the form around the picker: Escape in the calendar must not reach it.
const onParentKeyDown = vi.fn();
const listen = (event: KeyboardEvent) => onParentKeyDown(event.key);
beforeEach(() => {
  onParentKeyDown.mockClear();
  document.addEventListener('keydown', listen);
});
afterEach(() => document.removeEventListener('keydown', listen));

function setup(initial = '') {
  function Harness() {
    const [value, setValue] = useState(initial);
    return (
      <>
        <span id="label">Close date</span>
        <DatePicker id="close" value={value} onChange={setValue} labelledBy="label" />
        <button type="button">elsewhere</button>
      </>
    );
  }
  const user = userEvent.setup();
  render(<Harness />);
  return {
    user,
    input: screen.getByRole('textbox', { name: 'Close date' }),
    toggle: screen.getByRole('button', { name: 'Choose a date' }),
  };
}

const calendar = () => screen.queryByRole('grid');

test('the calendar opens with focus on the chosen day', async () => {
  const { user, toggle } = setup('2027/03/05');
  expect(calendar()).not.toBeInTheDocument();
  await user.click(toggle);
  expect(toggle).toHaveAttribute('aria-expanded', 'true');
  expect(calendar()).toBeInTheDocument();
  expect(document.activeElement).toHaveAccessibleName(/March 5th, 2027/);
});

test('with no date chosen, focus goes to today', async () => {
  const { user, toggle } = setup();
  await user.click(toggle);
  expect(document.activeElement).toHaveAccessibleName(/^Today/);
});

test('picking a day fills the text and closes the calendar', async () => {
  const { user, toggle, input } = setup('2027/03/05');
  await user.click(toggle);
  await user.click(screen.getByRole('button', { name: /March 18th, 2027/ }));
  expect(input).toHaveValue('2027/03/18');
  expect(calendar()).not.toBeInTheDocument();
});

test('picking the chosen day again keeps the date', async () => {
  const { user, toggle, input } = setup('2027/03/05');
  await user.click(toggle);
  await user.click(screen.getByRole('button', { name: /March 5th, 2027/ }));
  expect(input).toHaveValue('2027/03/05');
  expect(calendar()).not.toBeInTheDocument();
});

test('the button closes the calendar again', async () => {
  const { user, toggle } = setup();
  await user.click(toggle);
  await user.click(toggle);
  expect(calendar()).not.toBeInTheDocument();
});

test('Escape closes only the calendar, not the form around it', async () => {
  const { user, toggle } = setup('2027/03/05');
  await user.click(toggle);
  await user.keyboard('{ArrowRight}');
  expect(document.activeElement).toHaveAccessibleName(/March 6th, 2027/);
  expect(calendar()).toBeInTheDocument();
  await user.keyboard('{Escape}');
  expect(calendar()).not.toBeInTheDocument();
  expect(onParentKeyDown).not.toHaveBeenCalledWith('Escape');

  // With the calendar closed, Escape is the form's again.
  await user.click(screen.getByRole('textbox', { name: 'Close date' }));
  await user.keyboard('{Escape}');
  expect(onParentKeyDown).toHaveBeenCalledWith('Escape');
});

test('a click outside closes the calendar, a click inside does not', async () => {
  const { user, toggle } = setup('2027/03/05');
  await user.click(toggle);
  await user.click(screen.getByRole('button', { name: /next month/i }));
  expect(screen.getByRole('grid', { name: /April 2027/ })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'elsewhere' }));
  expect(calendar()).not.toBeInTheDocument();
});

test('a typed date is tidied on blur; text that is not a date is left alone', async () => {
  const { user, input } = setup();
  await user.type(input, '2027-3-5');
  await user.tab();
  expect(input).toHaveValue('2027/03/05');
  await user.clear(input);
  await user.type(input, 'soon');
  await user.tab();
  expect(input).toHaveValue('soon');
});
