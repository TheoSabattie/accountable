import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ChoiceCards } from './ChoiceCards';

function Shipping() {
  const [value, setValue] = useState<'fast' | 'slow' | null>(null);
  return (
    <ChoiceCards
      label="Shipping"
      value={value}
      onChange={setValue}
      choices={[
        { value: 'fast', title: 'Fast', detail: 'Arrives tomorrow' },
        { value: 'slow', title: 'Slow' },
      ]}
    />
  );
}

test('nothing is chosen at first, and picking a card chooses it', async () => {
  render(<Shipping />);
  expect(screen.getByRole('group', { name: 'Shipping' })).toBeInTheDocument();
  const fast = screen.getByRole('radio', { name: /^Fast/ });
  const slow = screen.getByRole('radio', { name: /^Slow/ });
  expect(fast).toHaveAccessibleName(/Arrives tomorrow/);
  expect(fast).not.toBeChecked();
  expect(slow).not.toBeChecked();

  await userEvent.click(slow);
  expect(slow).toBeChecked();
  await userEvent.click(fast);
  expect(fast).toBeChecked();
  expect(slow).not.toBeChecked();
});
