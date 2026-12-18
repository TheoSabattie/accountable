import { useMemo } from 'react';
import { Drawer } from '../components/Drawer';
import { TextField } from '../components/fields/TextField';
import { TextArea } from '../components/fields/TextArea';
import { useOrganizations, useSaveOrganization } from '../lib/api';
import type { Organization } from '../lib/types';
import { t } from '../i18n';
import { orNull, useFormState, useSaveFailed } from './useFormState';

type Props = {
  record?: Organization;
  onClose: () => void;
  onSaved: (saved: Organization) => void;
};

export function OrganizationForm({ record, onClose, onSaved }: Props) {
  const { values, set, dirty, errors, setErrors } = useFormState({
    name: record?.name ?? '',
    website: record?.website ?? '',
    industry: record?.industry ?? '',
    notes: record?.notes ?? '',
  });
  const save = useSaveOrganization();
  const saveFailed = useSaveFailed(setErrors, ['name']);
  const organizations = useOrganizations();
  const industries = useMemo(
    () =>
      [
        ...new Set((organizations.data ?? []).map((o) => o.industry).filter(Boolean) as string[]),
      ].sort(),
    [organizations.data],
  );

  const submit = () => {
    if (!values.name.trim()) return setErrors({ name: 'required' });
    save.mutate(
      {
        id: record?.id,
        input: {
          name: values.name.trim(),
          website: orNull(values.website),
          industry: orNull(values.industry),
          notes: orNull(values.notes),
        },
      },
      {
        onSuccess: onSaved,
        onError: saveFailed,
      },
    );
  };

  return (
    <Drawer
      open
      title={record ? t('organizations.editTitle') : t('organizations.new')}
      dirty={dirty}
      saveLabel={t('organizations.save')}
      saving={save.isPending}
      onSubmit={submit}
      onClose={onClose}
    >
      <TextField
        label={t('field.name')}
        value={values.name}
        onChange={(v) => set('name', v)}
        required
        error={errors.name}
      />
      <TextField
        label={t('field.website')}
        value={values.website}
        onChange={(v) => set('website', v)}
        placeholder={t('website.placeholder')}
      />
      <TextField
        label={t('field.industry')}
        value={values.industry}
        onChange={(v) => set('industry', v)}
        suggestions={industries}
      />
      <TextArea
        label={t('field.notes')}
        value={values.notes}
        onChange={(v) => set('notes', v)}
        rows={5}
      />
    </Drawer>
  );
}
