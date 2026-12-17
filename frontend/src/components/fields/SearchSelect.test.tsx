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
      <SearchSelect
        label="Contact"
        value={1}
        options={[{ id: 1, label: 'Ann' }]}
        noneLabel="No contact"
        onChange={vi.fn()}
      />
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

describe('the list', () => {
  function grouped(error?: string) {
    const onChange = vi.fn();
    render(
      <SearchSelect
        label="Main contact"
        value={2}
        options={[
          { id: 1, label: 'Ann', sub: 'Buyer', group: 'At Acme' },
          { id: 2, label: 'Bob', group: 'At Acme' },
          { id: 3, label: 'Cleo', sub: null, group: 'Everyone else' },
        ]}
        noneLabel="No main contact"
        onChange={onChange}
        error={error}
      />,
    );
    return { onChange, input: screen.getByRole('combobox', { name: 'Main contact' }) };
  }

  test('opens on focus with the choice for none, group headers and details', async () => {
    const { input } = grouped();
    expect(input).toHaveValue('Bob');
    await userEvent.click(input);
    expect(input).toHaveAttribute('aria-expanded', 'true');
    expect(input).toHaveValue('');
    const list = screen.getByRole('listbox', { name: 'Main contact' });
    expect(list).toHaveTextContent('No main contactAt AcmeAnnBuyerBobEveryone elseCleo');
    expect(screen.getByRole('option', { name: 'Bob' })).toHaveAttribute('aria-selected', 'true');
  });

  test('typing filters by name or detail, and says when nothing matches', async () => {
    const { input } = grouped();
    await userEvent.type(input, 'buy');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
      'No main contact',
      'AnnBuyer',
    ]);
    await userEvent.type(input, 'zz');
    expect(screen.getByText('No match')).toBeInTheDocument();
  });

  test('a click picks an option', async () => {
    const { input, onChange } = grouped();
    await userEvent.click(input);
    await userEvent.hover(screen.getByRole('option', { name: 'Cleo' }));
    expect(input).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('option', { name: 'Cleo' }).id,
    );
    await userEvent.click(screen.getByRole('option', { name: 'Cleo' }));
    expect(onChange).toHaveBeenCalledWith(3);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  test('Escape closes the list without reaching the form around it', async () => {
    // Stands for the form around the select.
    const onKeyDown = vi.fn();
    const listen = (event: KeyboardEvent) => onKeyDown(event.key);
    document.addEventListener('keydown', listen);
    onTestFinished(() => document.removeEventListener('keydown', listen));
    render(
      <SearchSelect
        label="Organization"
        value={null}
        options={[{ id: 1, label: 'Acme Corp' }]}
        noneLabel="No organization"
        onChange={() => {}}
      />,
    );
    const input = screen.getByRole('combobox', { name: 'Organization' });
    await userEvent.type(input, 'ac');
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(onKeyDown).not.toHaveBeenCalledWith('Escape');
    expect(input).toHaveValue('');
    await userEvent.keyboard('{Escape}');
    expect(onKeyDown).toHaveBeenCalledWith('Escape');
  });

  test('the down arrow opens a closed list and stops at its end', async () => {
    const { input, onChange } = grouped();
    await userEvent.click(input);
    await userEvent.keyboard('{Escape}{ArrowDown}');
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}{Enter}');
    expect(onChange).toHaveBeenCalledWith(3);
  });

  test('leaving the box closes the list and keeps the value', async () => {
    const { input, onChange } = grouped();
    await userEvent.type(input, 'ann');
    await userEvent.tab();
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(input).toHaveValue('Bob');
    expect(onChange).not.toHaveBeenCalled();
  });

  test('an error marks it invalid and describes it', () => {
    const { input } = grouped('required');
    expect(input).toBeInvalid();
    expect(input).toHaveAccessibleDescription('Required');
  });
});

test('with no options at all, only the choice for none shows, without "No match"', async () => {
  render(
    <SearchSelect
      label="Organization"
      value={null}
      options={[]}
      noneLabel="No organization"
      onChange={() => {}}
    />,
  );
  await userEvent.click(screen.getByRole('combobox', { name: 'Organization' }));
  expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['No organization']);
  expect(screen.queryByText('No match')).not.toBeInTheDocument();
});
