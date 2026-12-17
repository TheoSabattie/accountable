import { useId } from 'react';
import { Field, describedBy } from './Field';
import { DatePicker } from './DatePicker';
import { t } from '../../i18n';

type Props = {
  label: string;
  date: string;
  time: string;
  onDateChange: (value: string) => void;
  onTimeChange: (value: string) => void;
  required?: boolean;
  error?: string;
};

/** A date (YYYY/MM/DD) and a 24-hour time (HH:MM). */
export function DateTimeField({
  label,
  date,
  time,
  onDateChange,
  onTimeChange,
  required,
  error,
}: Props) {
  const id = useId();
  return (
    <Field id={id} label={label} required={required} error={error}>
      <div className="date-time">
        <DatePicker
          id={id}
          value={date}
          onChange={onDateChange}
          invalid={!!error}
          describedBy={describedBy(id, error)}
        />
        <input
          className="input mono time-input"
          aria-label={t('field.time')}
          placeholder={t('time.placeholder')}
          inputMode="numeric"
          autoComplete="off"
          value={time}
          onChange={(e) => onTimeChange(e.target.value)}
          aria-invalid={!!error}
        />
      </div>
    </Field>
  );
}

/** Reads `14:30` or `9:05`; returns [hours, minutes] or undefined. */
export function parseTime(text: string): [number, number] | undefined {
  const match = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!match) return undefined;
  const [h, m] = [Number(match[1]), Number(match[2])];
  return h < 24 && m < 60 ? [h, m] : undefined;
}
