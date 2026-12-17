import { useEffect, useRef, useState } from 'react';
import { DayPicker } from 'react-day-picker';
import { CalendarDays } from 'lucide-react';
import { t } from '../../i18n';
import { parseDate } from '../../lib/parse';
import { formatDate, isoDate } from '../../lib/format';

type Props = {
  id: string;
  /** The text as typed: YYYY/MM/DD. */
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  describedBy?: string;
  labelledBy?: string;
};

/** A text box that shows and accepts YYYY/MM/DD, with a calendar beside it (concern 3). */
export function DatePicker({ id, value, onChange, invalid, describedBy, labelledBy }: Props) {
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const popover = useRef<HTMLDivElement>(null);
  const iso = parseDate(value);
  const selected = iso ? new Date(`${iso}T00:00:00`) : undefined;

  useEffect(() => {
    if (!open) return;
    const box = wrapper.current;
    const close = (event: MouseEvent) => {
      if (!box?.contains(event.target as Node)) setOpen(false);
    };
    // Escape, from the text box, the button or the calendar, closes the calendar only, not the form around it.
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      event.preventDefault();
      setOpen(false);
    };
    document.addEventListener('mousedown', close);
    box?.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', close);
      box?.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  // Opening the calendar puts focus on its chosen day (or today), so the arrow keys move from there.
  useEffect(() => {
    if (open) popover.current?.querySelector<HTMLElement>('[role="grid"] [tabindex="0"]')?.focus();
  }, [open]);

  return (
    <div className="date-input" ref={wrapper}>
      <input
        id={id}
        className="input mono"
        placeholder={t('date.placeholder')}
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => {
          const parsed = parseDate(value);
          if (parsed) onChange(formatDate(parsed));
        }}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        aria-labelledby={labelledBy}
      />
      <button
        type="button"
        className="icon-button date-button"
        aria-label={t('date.openPicker')}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <CalendarDays aria-hidden="true" />
      </button>
      {open && (
        <div className="date-popover" ref={popover}>
          <DayPicker
            mode="single"
            selected={selected}
            defaultMonth={selected}
            weekStartsOn={1}
            onSelect={(date) => {
              if (date) onChange(formatDate(isoDate(date)));
              setOpen(false);
            }}
          />
        </div>
      )}
    </div>
  );
}
