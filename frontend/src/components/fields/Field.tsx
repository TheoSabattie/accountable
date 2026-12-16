import type { ReactNode } from 'react';
import { errorText, t } from '../../i18n';

type Props = {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: ReactNode;
  children: ReactNode;
  /** For groups of controls (segmented, radios): a legend-like label without `for`. */
  group?: boolean;
};

/** A label above a control, "Required" in muted text, and the error under it. */
export function Field({ id, label, required, error, hint, children, group }: Props) {
  const LabelTag = group ? 'span' : 'label';
  return (
    <div className={`field${error ? ' has-error' : ''}`}>
      <div className="field-label">
        <LabelTag id={`${id}-label`} {...(group ? {} : { htmlFor: id })}>
          {label}
        </LabelTag>
        {required && <span className="field-required">{t('common.required')}</span>}
      </div>
      {children}
      {hint && !error && <p className="field-hint">{hint}</p>}
      {error && (
        <p className="field-error" id={`${id}-error`}>
          {errorText(error)}
        </p>
      )}
    </div>
  );
}

export const describedBy = (id: string, error?: string) => (error ? `${id}-error` : undefined);
