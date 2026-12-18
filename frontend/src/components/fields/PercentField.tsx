import { useId } from 'react';
import { Field, describedBy } from './Field';

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
};

export function PercentField({ label, value, onChange, error, hint }: Props) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <div className="affix-input suffix">
        <input
          id={id}
          className="input mono"
          inputMode="numeric"
          autoComplete="off"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^\d]/g, '').slice(0, 3))}
          aria-invalid={!!error}
          aria-describedby={describedBy(id, error)}
        />
        <span className="affix" aria-hidden="true">
          %
        </span>
      </div>
    </Field>
  );
}
