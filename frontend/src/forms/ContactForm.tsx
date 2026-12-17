import { Drawer } from '../components/Drawer';
import { TextField } from '../components/fields/TextField';
import { SearchSelect } from '../components/fields/SearchSelect';
import { Segmented } from '../components/fields/Segmented';
import { useOrganizations, useSaveContact, type ContactInput } from '../lib/api';
import { STATUSES, type Contact, type Status } from '../lib/types';
import { statusLabel, t } from '../i18n';
import { orNull, useFormState, useSaveFailed } from './useFormState';

type Props = {
  record?: Contact;
  defaults?: Partial<ContactInput>;
  onClose: () => void;
  onSaved: (saved: Contact) => void;
};

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** An edited contact starts from its own values; a new one from the defaults it was opened with. */
function initialValues(record?: Contact, defaults?: Partial<ContactInput>) {
  if (record) {
    return {
      name: record.name,
      email: record.email ?? '',
      phone: record.phone ?? '',
      job_title: record.job_title ?? '',
      organization_id: record.organization_id,
      status: record.status,
    };
  }
  return {
    name: '',
    email: '',
    phone: '',
    job_title: '',
    organization_id: defaults?.organization_id ?? null,
    status: defaults?.status ?? ('lead' as Status),
  };
}

export function ContactForm({ record, defaults, onClose, onSaved }: Props) {
  const { values, set, dirty, errors, setErrors } = useFormState(initialValues(record, defaults));
  const save = useSaveContact();
  const saveFailed = useSaveFailed(setErrors, ['name', 'email', 'organization_id']);
  const organizations = useOrganizations();

  const submit = () => {
    const found: Record<string, string> = {};
    if (!values.name.trim()) found.name = 'required';
    if (values.email.trim() && !EMAIL.test(values.email.trim())) found.email = 'invalid_email';
    if (Object.keys(found).length) return setErrors(found);
    save.mutate(
      {
        id: record?.id,
        input: {
          name: values.name.trim(),
          email: orNull(values.email),
          phone: orNull(values.phone),
          job_title: orNull(values.job_title),
          organization_id: values.organization_id,
          status: values.status,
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
      title={record ? t('contacts.editTitle') : t('contacts.new')}
      dirty={dirty}
      saveLabel={t('contacts.save')}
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
        label={t('field.email')}
        type="email"
        value={values.email}
        onChange={(v) => set('email', v)}
        error={errors.email}
      />
      <div className="form-row">
        <TextField
          label={t('field.phone')}
          type="tel"
          value={values.phone}
          onChange={(v) => set('phone', v)}
        />
        <TextField
          label={t('field.jobTitle')}
          value={values.job_title}
          onChange={(v) => set('job_title', v)}
        />
      </div>
      <SearchSelect
        label={t('field.organization')}
        value={values.organization_id}
        noneLabel={t('select.noOrganization')}
        options={(organizations.data ?? []).map((o) => ({
          id: o.id,
          label: o.name,
          sub: o.industry,
        }))}
        onChange={(v) => set('organization_id', v)}
        error={errors.organization_id}
      />
      <Segmented
        label={t('field.status')}
        value={values.status}
        options={STATUSES.map((s) => ({ value: s, label: statusLabel(s) }))}
        onChange={(v) => set('status', v)}
      />
    </Drawer>
  );
}
