import { useId } from 'react';
import { Field, describedBy } from './Field';
import { numberFormat } from '../../i18n';
import { parseAmount } from '../../lib/parse';
import { formatAmountInput } from '../../lib/format';

type Props = {
  label: string;
  /** The text as typed; the form reads it with parseAmount when saving. */
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  error?: string;
};

/** An amount with its currency, lenient about separators (concern 4). */
export function MoneyField({ label, value, onChange, required, error }: Props) {
  const id = useId();
  const f = numberFormat();
  const reformat = () => {
    const cents = parseAmount(value);
    if (cents !== undefined) onChange(formatAmountInput(cents));
  };
  return (
    <Field id={id} label={label} required={required} error={error}>
      <div className={`affix-input${f.symbolPosition === 'after' ? ' suffix' : ''}`}>
        <span className="affix" aria-hidden="true">
          {f.currencySymbol}
        </span>
        <input
          id={id}
          className="input mono"
          inputMode="decimal"
          autoComplete="off"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={reformat}
          aria-invalid={!!error}
          aria-describedby={describedBy(id, error)}
        />
      </div>
    </Field>
  );
}
