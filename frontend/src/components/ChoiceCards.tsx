import { useId, type ReactNode } from 'react';

type Choice<T extends string> = { value: T; title: string; detail?: ReactNode };

type Props<T extends string> = {
  label: string;
  choices: Choice<T>[];
  value: T | null;
  onChange: (value: T) => void;
};

/** Radio buttons shown as cards. None is chosen until the user picks one. */
export function ChoiceCards<T extends string>({ label, choices, value, onChange }: Props<T>) {
  const name = useId();
  return (
    <fieldset className="choices">
      <legend className="visually-hidden">{label}</legend>
      {choices.map((choice) => (
        <label key={choice.value} className={`choice${value === choice.value ? ' on' : ''}`}>
          <input
            type="radio"
            name={name}
            value={choice.value}
            checked={value === choice.value}
            onChange={() => onChange(choice.value)}
          />
          <span className="choice-text">
            <span className="choice-title">{choice.title}</span>
            {choice.detail && <span className="choice-detail">{choice.detail}</span>}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
