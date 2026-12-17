import { useId, type InputHTMLAttributes } from 'react';
import { Field, describedBy } from './Field';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  error?: string;
  suggestions?: string[];
};

export function TextField({
  label,
  value,
  onChange,
  required,
  error,
  suggestions,
  ...rest
}: Props) {
  const id = useId();
  const listId = suggestions ? `${id}-list` : undefined;
  return (
    <Field id={id} label={label} required={required} error={error}>
      <input
        id={id}
        className="input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!error}
        aria-describedby={describedBy(id, error)}
        list={listId}
        {...rest}
      />
      {suggestions && (
        <datalist id={listId}>
          {suggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}
    </Field>
  );
}
