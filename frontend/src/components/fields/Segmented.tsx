import { useId } from 'react';
import { Field } from './Field';

type Option<T extends string> = { value: T; label: string; count?: number };

type Props<T extends string> = {
  label: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  required?: boolean;
  /** Without the field label above, for filters. */
  bare?: boolean;
};

/** A row of buttons where one is chosen: radio buttons underneath. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  required,
  bare,
}: Props<T>) {
  const id = useId();
  const control = (
    <div
      className="segmented"
      role="radiogroup"
      aria-labelledby={bare ? undefined : `${id}-label`}
      aria-label={bare ? label : undefined}
    >
      {options.map((option) => (
        <label key={option.value} className={`segment${option.value === value ? ' on' : ''}`}>
          <input
            type="radio"
            name={id}
            value={option.value}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
          />
          <span>{option.label}</span>
          {option.count !== undefined && <span className="segment-count mono">{option.count}</span>}
        </label>
      ))}
    </div>
  );
  if (bare) return control;
  return (
    <Field id={id} label={label} required={required} group>
      {control}
    </Field>
  );
}
