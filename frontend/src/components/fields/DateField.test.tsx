import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DateField } from './DateField';

function Harness({ initial = '' }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <DateField label="Close date" value={value} onChange={setValue} />
      <output data-testid="value">{value}</output>
    </>
  );
}

test('typing a date reformats it on blur', async () => {
  render(<Harness />);
  const input = screen.getByLabelText('Close date');
  await userEvent.type(input, '2027-3-5');
  await userEvent.tab();
  expect(input).toHaveValue('2027/03/05');
});

test('the picker and typing agree', async () => {
  render(<Harness initial="2027/03/05" />);
  await userEvent.click(screen.getByRole('button', { name: 'Choose a date' }));
  // The picker opens on the typed date's month, with that day selected.
  const selected = screen.getByRole('button', { name: /March 5th, 2027/ });
  expect(selected.closest('[aria-selected="true"], .rdp-selected')).not.toBeNull();
  await userEvent.click(screen.getByRole('button', { name: /March 18th, 2027/ }));
  expect(screen.getByLabelText('Close date')).toHaveValue('2027/03/18');
});

test('an impossible date stays as typed', async () => {
  render(<Harness />);
  const input = screen.getByLabelText('Close date');
  await userEvent.type(input, '2027/02/30');
  await userEvent.tab();
  expect(input).toHaveValue('2027/02/30');
});
