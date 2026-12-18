import { useId } from 'react';
import { Field, describedBy } from './Field';

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  error?: string;
  rows?: number;
};

export function TextArea({ label, value, onChange, required, error, rows = 4 }: Props) {
  const id = useId();
  return (
    <Field id={id} label={label} required={required} error={error}>
      <textarea
        id={id}
        className="input textarea"
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!error}
        aria-describedby={describedBy(id, error)}
      />
    </Field>
  );
}
