import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SearchSelect } from './SearchSelect';

function setup(value: number | null = 1) {
  const onChange = vi.fn();
  render(
    <SearchSelect
      label="Organization"
      value={value}
      options={[
        { id: 1, label: 'Acme Corp' },
        { id: 2, label: 'Beta Ltd' },
      ]}
      noneLabel="No organization"
      onChange={onChange}
    />,
  );
  return { onChange, input: screen.getByRole('combobox', { name: 'Organization' }) };
}

test('Enter picks the first match of the typed text', async () => {
  const { onChange, input } = setup(null);
  await userEvent.type(input, 'beta{Enter}');
  expect(onChange).toHaveBeenCalledWith(2);
});

test('Enter on typed text that matches nothing keeps the value and throws nothing', async () => {
  const { onChange, input } = setup();
  await userEvent.type(input, 'zzz{Enter}');
  expect(onChange).not.toHaveBeenCalled();
  expect(input).not.toHaveAttribute('aria-activedescendant');
});

test('Enter without typing or using the arrows keeps the value', async () => {
  const { onChange, input } = setup();
  await userEvent.click(input);
  await userEvent.keyboard('{Enter}');
  expect(onChange).not.toHaveBeenCalled();
});

test('Enter without typing submits the form around it', async () => {
  const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
  render(
    <form onSubmit={onSubmit}>
      <SearchSelect label="Contact" value={1} options={[{ id: 1, label: 'Ann' }]} noneLabel="No contact" onChange={vi.fn()} />
    </form>,
  );
  await userEvent.click(screen.getByRole('combobox', { name: 'Contact' }));
  await userEvent.keyboard('{Enter}');
  expect(onSubmit).toHaveBeenCalled();
});

test('the arrows then Enter can still pick "No organization"', async () => {
  const { onChange, input } = setup();
  await userEvent.click(input);
  await userEvent.keyboard('{ArrowDown}{ArrowUp}{Enter}');
  expect(onChange).toHaveBeenCalledWith(null);
});
