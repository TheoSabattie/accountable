import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MoneyField } from './MoneyField';

function Harness({ initial = '' }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <MoneyField label="Value" value={value} onChange={setValue} />
      <button type="button">elsewhere</button>
    </>
  );
}

test.each([
  ['12500', '12,500'],
  ['12 500,50', '12,500.50'],
  ['$1000000.5', '1,000,000.50'],
])('reformats %s as %s on blur', async (typed, shown) => {
  render(<Harness />);
  const input = screen.getByLabelText('Value');
  await userEvent.type(input, typed);
  await userEvent.click(screen.getByRole('button', { name: 'elsewhere' }));
  expect(input).toHaveValue(shown);
});

test('leaves text it cannot read as typed', async () => {
  render(<Harness />);
  const input = screen.getByLabelText('Value');
  await userEvent.type(input, '12abc');
  await userEvent.tab();
  expect(input).toHaveValue('12abc');
});
