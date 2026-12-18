import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DateTimeField, parseTime } from './DateTimeField';
import { Field } from './Field';
import { MoneyField } from './MoneyField';
import { PercentField } from './PercentField';
import { Segmented } from './Segmented';
import { TextArea } from './TextArea';
import { TextField } from './TextField';
import { numberFormats } from '../../i18n/formats';

describe('Field', () => {
  test('shows its label, "Required" and a hint', () => {
    render(
      <Field id="name" label="Name" required hint="As on the invoice">
        <input id="name" />
      </Field>,
    );
    expect(screen.getByLabelText('Name')).toBeInTheDocument();
    expect(screen.getByText('Required')).toBeInTheDocument();
    expect(screen.getByText('As on the invoice')).toBeInTheDocument();
  });

  test('an error replaces the hint; an unknown error code reads as invalid', () => {
    render(
      <Field id="name" label="Name" error="something_new" hint="As on the invoice">
        <input id="name" />
      </Field>,
    );
    expect(screen.queryByText('As on the invoice')).not.toBeInTheDocument();
    expect(screen.getByText('This value is not valid.')).toBeInTheDocument();
  });

  test('a group label is not tied to one control', () => {
    render(
      <Field id="kind" label="Kind" group>
        <input id="kind" />
      </Field>,
    );
    expect(screen.getByRole('textbox')).not.toHaveAccessibleName();
  });
});

describe('TextField', () => {
  test('passes typing on and offers suggestions', async () => {
    const onChange = vi.fn();
    render(
      <TextField
        label="Industry"
        value=""
        onChange={onChange}
        suggestions={['Software', 'Retail']}
      />,
    );
    const input = screen.getByRole('combobox', { name: 'Industry' });
    await userEvent.type(input, 'S');
    expect(onChange).toHaveBeenCalledWith('S');
    const options = document.querySelectorAll(`#${CSS.escape(input.getAttribute('list')!)} option`);
    expect([...options].map((o) => o.getAttribute('value'))).toEqual(['Software', 'Retail']);
  });

  test('an error marks the box invalid and describes it', () => {
    render(
      <TextField label="Email" value="x" onChange={() => {}} error="invalid_email" required />,
    );
    const input = screen.getByRole('textbox', { name: 'Email' });
    expect(input).toBeInvalid();
    expect(input).toHaveAccessibleDescription('Enter an email address like jane@example.com.');
  });

  test('without an error it is valid and has no description', () => {
    render(<TextField label="Email" value="x" onChange={() => {}} />);
    const input = screen.getByRole('textbox', { name: 'Email' });
    expect(input).toBeValid();
    expect(input).not.toHaveAccessibleDescription();
  });
});

describe('TextArea', () => {
  test('passes typing on, and shows its error', async () => {
    const onChange = vi.fn();
    render(<TextArea label="Notes" value="" onChange={onChange} error="required" rows={2} />);
    const box = screen.getByRole('textbox', { name: 'Notes' });
    await userEvent.type(box, 'H');
    expect(onChange).toHaveBeenCalledWith('H');
    expect(box).toHaveAccessibleDescription('Required');
  });
});

describe('PercentField', () => {
  function Harness({ error }: { error?: string }) {
    const [value, setValue] = useState('');
    return (
      <PercentField
        label="Probability"
        value={value}
        onChange={setValue}
        error={error}
        hint="From the stage"
      />
    );
  }

  test('keeps digits only, three at most', async () => {
    render(<Harness />);
    const input = screen.getByRole('textbox', { name: 'Probability' });
    await userEvent.type(input, '4a5%67');
    expect(input).toHaveValue('456');
    expect(screen.getByText('From the stage')).toBeInTheDocument();
  });

  test('shows its error', () => {
    render(<Harness error="out_of_range" />);
    expect(screen.getByRole('textbox', { name: 'Probability' })).toHaveAccessibleDescription(
      'Enter a number from 0 to 100.',
    );
  });
});

describe('MoneyField', () => {
  test('shows the currency symbol and its error', () => {
    render(
      <MoneyField label="Value" value="abc" onChange={() => {}} error="invalid_amount" required />,
    );
    expect(screen.getByText('$')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Value' })).toHaveAccessibleDescription(
      'Enter an amount like 12,500 or 12,500.50.',
    );
  });

  test('in a language that puts the symbol after the amount, so does the field', () => {
    const english = numberFormats.en;
    numberFormats.en = {
      currencySymbol: '€',
      symbolPosition: 'after',
      thousands: ' ',
      decimal: ',',
    };
    try {
      const { container } = render(<MoneyField label="Value" value="" onChange={() => {}} />);
      expect(screen.getByText('€')).toBeInTheDocument();
      expect(container.querySelector('.affix-input')).toHaveClass('suffix');
    } finally {
      numberFormats.en = english;
    }
  });
});

describe('Segmented', () => {
  const options = [
    { value: 'all', label: 'All', count: 3 },
    { value: 'lead', label: 'Lead' },
  ];

  test('is a labelled group of radios, one chosen', async () => {
    const onChange = vi.fn();
    render(<Segmented label="Status" options={options} value="all" onChange={onChange} required />);
    const group = screen.getByRole('radiogroup', { name: 'Status' });
    expect(group).toHaveTextContent('All3Lead');
    expect(screen.getByRole('radio', { name: /All/ })).toBeChecked();
    expect(screen.getByText('Required')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Lead' }));
    expect(onChange).toHaveBeenCalledWith('lead');
  });

  test('bare, it has no label above but keeps its name', () => {
    render(<Segmented label="Filter" options={options} value="lead" onChange={() => {}} bare />);
    expect(screen.getByRole('radiogroup', { name: 'Filter' })).toBeInTheDocument();
    expect(screen.queryByText('Filter')).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Lead' })).toBeChecked();
  });
});

describe('DateTimeField', () => {
  function Harness({ error }: { error?: string }) {
    const [date, setDate] = useState('2026/12/15');
    const [time, setTime] = useState('');
    return (
      <DateTimeField
        label="When"
        date={date}
        time={time}
        onDateChange={setDate}
        onTimeChange={setTime}
        required
        error={error}
      />
    );
  }

  test('takes a date and a time', async () => {
    render(<Harness />);
    expect(screen.getByRole('textbox', { name: 'When' })).toHaveValue('2026/12/15');
    const time = screen.getByRole('textbox', { name: 'Time' });
    await userEvent.type(time, '14:30');
    expect(time).toHaveValue('14:30');
    expect(time).toBeValid();
  });

  test('an error marks both boxes invalid', () => {
    render(<Harness error="invalid_date" />);
    expect(screen.getByRole('textbox', { name: 'When' })).toHaveAccessibleDescription(
      'Enter a date like 2026/12/15.',
    );
    expect(screen.getByRole('textbox', { name: 'Time' })).toBeInvalid();
  });

  test.each([
    ['14:30', [14, 30]],
    [' 9:05 ', [9, 5]],
    ['0:00', [0, 0]],
    ['24:00', undefined],
    ['12:60', undefined],
    ['1430', undefined],
    ['', undefined],
  ])('reads the time "%s"', (text, expected) => {
    expect(parseTime(text)).toEqual(expected);
  });
});
