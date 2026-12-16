import { useMemo, useState } from 'react';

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
