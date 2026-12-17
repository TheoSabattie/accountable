import { useMemo, useState } from 'react';
import { useToast } from '../components/Toast';
import { ApiError } from '../lib/api';
import { errorText, t } from '../i18n';

/** Form values, a setter per field, and whether anything changed. */
export function useFormState<T extends Record<string, unknown>>(initial: T) {
  const [start] = useState(initial);
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof T | string, string>>>({});
  const dirty = useMemo(() => JSON.stringify(values) !== JSON.stringify(start), [values, start]);
  const set = <K extends keyof T>(field: K, value: T[K]) => {
    setValues((v) => ({ ...v, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  };
  return { values, setValues, set, dirty, errors, setErrors };
}

/** Empty text becomes null for the API. */
export const orNull = (text: string) => (text.trim() === '' ? null : text.trim());

/**
 * What to do when a save fails: field codes for fields the form shows go
 * under those fields; anything else (a deleted linked record, a 404, a server
 * or network error) gets an error toast, so a failed save never goes unnoticed.
 */
export function useSaveFailed(
  setErrors: (errors: Record<string, string>) => void,
  shown: string[],
  rename: Record<string, string> = {},
) {
  const toast = useToast();
  return (error: unknown) => {
    const codes = error instanceof ApiError ? error.errors : {};
    const onFields: Record<string, string> = {};
    const elsewhere: string[] = [];
    for (const [field, code] of Object.entries(codes)) {
      const name = rename[field] ?? field;
      if (shown.includes(name)) onFields[name] = code;
      else elsewhere.push(code);
    }
    setErrors(onFields);
    if (elsewhere.length) toast(errorText(elsewhere[0]), 'error');
    else if (!Object.keys(onFields).length) {
      toast(
        error instanceof ApiError && error.status === 404
          ? t('error.not_found')
          : t('common.saveFailed'),
        'error',
      );
    }
  };
}
