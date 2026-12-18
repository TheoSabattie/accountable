import { useId, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Field, describedBy } from './Field';
import { t } from '../../i18n';

export type SelectOption = { id: number; label: string; sub?: string | null; group?: string };

type Props = {
  label: string;
  value: number | null;
  options: SelectOption[];
  onChange: (value: number | null) => void;
  /** The choice for no value, such as "No organization". */
  noneLabel: string;
  error?: string;
};

/** A combobox: type to filter, arrows to move, enter to pick. */
export function SearchSelect({ label, value, options, onChange, noneLabel, error }: Props) {
  const id = useId();
  const listId = `${id}-list`;
  const selected = options.find((o) => o.id === value) ?? null;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  // Enter picks a row only once the user has typed or moved with the arrows;
  // before that it leaves the value as it is and submits the form.
  const [browsing, setBrowsing] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);

  const choices = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matching = q
      ? options.filter((o) => `${o.label} ${o.sub ?? ''}`.toLowerCase().includes(q))
      : options;
    return [
      { id: null, label: noneLabel } as {
        id: number | null;
        label: string;
        sub?: string | null;
        group?: string;
      },
      ...matching,
    ];
  }, [options, query, noneLabel]);

  const pick = (choice: { id: number | null }) => {
    onChange(choice.id);
    setOpen(false);
    setQuery('');
    setBrowsing(false);
  };

  const show = (index: number) => {
    setActive(index);
    listRef.current?.querySelector(`[data-index="${index}"]`)?.scrollIntoView({ block: 'nearest' });
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setBrowsing(true);
      if (!open) setOpen(true);
      show(Math.min(active + 1, choices.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setBrowsing(true);
      show(Math.max(active - 1, 0));
    } else if (event.key === 'Enter' && open && !browsing) {
      setOpen(false);
      setQuery('');
    } else if (event.key === 'Enter' && open) {
      event.preventDefault();
      // Typed text that matches nothing leaves no choice to pick.
      if (choices[active]) pick(choices[active]);
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      setQuery('');
    }
  };

  let lastGroup: string | undefined;
  return (
    <Field id={id} label={label} error={error}>
      <div className="combo">
        <input
          id={id}
          className="input"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && choices[active] ? `${id}-opt-${active}` : undefined}
          aria-invalid={!!error}
          aria-describedby={describedBy(id, error)}
          autoComplete="off"
          placeholder={selected?.label ?? noneLabel}
          value={open ? query : (selected?.label ?? '')}
          onFocus={() => {
            setOpen(true);
            setActive(0);
            setBrowsing(false);
          }}
          onClick={() => setOpen(true)}
          onBlur={() => {
            setOpen(false);
            setQuery('');
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setBrowsing(true);
            setActive(e.target.value ? 1 : 0);
          }}
          onKeyDown={onKeyDown}
        />
        <ChevronDown className="combo-chevron" aria-hidden="true" />
        {open && (
          <ul className="combo-list" id={listId} role="listbox" ref={listRef} aria-label={label}>
            {choices.length === 1 && query && (
              <li className="combo-empty">{t('select.noMatch')}</li>
            )}
            {choices.map((choice, index) => {
              const header = choice.group && choice.group !== lastGroup ? choice.group : null;
              lastGroup = choice.group;
              return (
                <li key={choice.id ?? 'none'} role="presentation">
                  {header && <div className="combo-group">{header}</div>}
                  <div
                    id={`${id}-opt-${index}`}
                    data-index={index}
                    role="option"
                    tabIndex={-1}
                    aria-selected={choice.id === value}
                    className={`combo-option${index === active ? ' active' : ''}${choice.id === null ? ' none' : ''}`}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      pick(choice);
                    }}
                    onMouseEnter={() => setActive(index)}
                  >
                    <span>{choice.label}</span>
                    {choice.sub && <span className="combo-sub">{choice.sub}</span>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Field>
  );
}
