import { useId } from 'react';
import { Field, describedBy } from './Field';
import { DatePicker } from './DatePicker';

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  error?: string;
};

export function DateField({ label, value, onChange, required, error }: Props) {
  const id = useId();
  return (
    <Field id={id} label={label} required={required} error={error}>
      <DatePicker
        id={id}
        value={value}
        onChange={onChange}
        invalid={!!error}
        describedBy={describedBy(id, error)}
      />
    </Field>
  );
}
