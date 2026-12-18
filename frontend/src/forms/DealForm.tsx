import { useId, useMemo } from 'react';
import { Drawer } from '../components/Drawer';
import { TextField } from '../components/fields/TextField';
import { SearchSelect, type SelectOption } from '../components/fields/SearchSelect';
import { MoneyField } from '../components/fields/MoneyField';
import { PercentField } from '../components/fields/PercentField';
import { DateField } from '../components/fields/DateField';
import { Field } from '../components/fields/Field';
import { useContacts, useMeta, useOrganizations, useSaveDeal, type DealInput } from '../lib/api';
import { usualProbabilities, type Probabilities } from '../lib/deals';
import { formatAmountInput, formatDate } from '../lib/format';
import { parseAmount, parseDate } from '../lib/parse';
import { STAGES, type Deal, type SavedDeal, type Stage } from '../lib/types';
import { stageLabel, t } from '../i18n';
import { useFormState, useSaveFailed } from './useFormState';
import { PageState } from '../pages/PageState';

type Props = {
  record?: Deal;
  defaults?: Partial<DealInput>;
  onClose: () => void;
  onSaved: (saved: SavedDeal, previous?: Deal) => void;
};

/** Backend field names to form field names. */
const FIELD = { value_cents: 'value', close_date: 'close_date' } as Record<string, string>;

/** The form needs each stage's usual probability, from `GET /api/meta`, first. */
export function DealForm(props: Props) {
  const meta = useMeta();
  if (meta.data) return <DealFormFields {...props} probabilities={usualProbabilities(meta.data)} />;
  return (
    <Drawer
      open
      title={props.record ? t('deals.editTitle') : t('deals.new')}
      dirty={false}
      saveLabel={t('deals.save')}
      saving
      onSubmit={() => {}}
      onClose={props.onClose}
    >
      <PageState error={meta.error} />
    </Drawer>
  );
}

/** An edited deal starts from its own values; a new one from the defaults it was opened with. */
function initialValues(probabilities: Probabilities, record?: Deal, defaults?: Partial<DealInput>) {
  if (record) {
    return {
      name: record.name,
      organization_id: record.organization_id,
      contact_id: record.contact_id,
      stage: record.stage,
      value: formatAmountInput(record.value_cents),
      probability: String(record.probability),
      close_date: formatDate(record.close_date),
    };
  }
  const stage: Stage = defaults?.stage ?? 'new';
  return {
    name: '',
    organization_id: defaults?.organization_id ?? null,
    contact_id: defaults?.contact_id ?? null,
    stage,
    value: '',
    probability: String(probabilities[stage]),
    close_date: formatDate(defaults?.close_date ?? null),
  };
}

type Values = ReturnType<typeof initialValues>;

/** The field errors, and the amount, probability and close date as read. */
function check(values: Values) {
  const errors: Record<string, string> = {};
  if (!values.name.trim()) errors.name = 'required';
  const cents = parseAmount(values.value);
  if (!values.value.trim()) errors.value = 'required';
  else if (cents === undefined) errors.value = 'invalid_amount';
  const probability = values.probability === '' ? null : Number(values.probability);
  if (probability !== null && (probability < 0 || probability > 100))
    errors.probability = 'out_of_range';
  const closeDate = values.close_date.trim() ? parseDate(values.close_date) : null;
  if (closeDate === undefined) errors.close_date = 'invalid_date';
  return { errors, cents, probability, closeDate };
}

function DealFormFields({
  record,
  defaults,
  onClose,
  onSaved,
  probabilities,
}: Props & { probabilities: Probabilities }) {
  const stageId = useId();
  const { values, set, setValues, dirty, errors, setErrors } = useFormState(
    initialValues(probabilities, record, defaults),
  );
  const save = useSaveDeal();
  const saveFailed = useSaveFailed(
    setErrors,
    ['name', 'organization_id', 'contact_id', 'value', 'probability', 'close_date'],
    FIELD,
  );
  const organizations = useOrganizations();
  const contacts = useContacts();

  const organizationOptions: SelectOption[] = (organizations.data ?? []).map((o) => ({
    id: o.id,
    label: o.name,
    sub: o.industry,
  }));

  // Concern 16: the chosen organization's contacts come first.
  const contactOptions: SelectOption[] = useMemo(() => {
    const all = contacts.data ?? [];
    const orgId = values.organization_id;
    if (orgId === null)
      return all.map((c) => ({ id: c.id, label: c.name, sub: c.organization_name }));
    const orgName = organizations.data?.find((o) => o.id === orgId)?.name ?? '';
    const here = all.filter((c) => c.organization_id === orgId);
    const others = all.filter((c) => c.organization_id !== orgId);
    return [
      ...here.map((c) => ({
        id: c.id,
        label: c.name,
        sub: c.job_title,
        group: t('select.thisOrganization', { name: orgName }),
      })),
      ...others.map((c) => ({
        id: c.id,
        label: c.name,
        sub: c.organization_name,
        group: t('select.others'),
      })),
    ];
  }, [contacts.data, organizations.data, values.organization_id]);

  const pickStage = (stage: Stage) => {
    // Concern 12: picking a stage fills in its usual probability. Going back to
    // the deal's own stage is no stage change, so its probability comes back (R3).
    const probability =
      record && stage === record.stage ? record.probability : probabilities[stage];
    setValues((v) => ({ ...v, stage, probability: String(probability) }));
  };

  const pickContact = (contactId: number | null) => {
    const contact = contacts.data?.find((c) => c.id === contactId);
    setValues((v) => ({
      ...v,
      contact_id: contactId,
      // Concern 16: a contact with an organization fills an empty organization.
      organization_id: v.organization_id ?? contact?.organization_id ?? null,
    }));
  };

  const submit = () => {
    const { errors: found, cents, probability, closeDate } = check(values);
    if (Object.keys(found).length) return setErrors(found);

    save.mutate(
      {
        id: record?.id,
        input: {
          name: values.name.trim(),
          organization_id: values.organization_id,
          contact_id: values.contact_id,
          stage: values.stage,
          value_cents: cents!,
          probability,
          close_date: closeDate ?? null,
        },
      },
      {
        onSuccess: (saved) => onSaved(saved, record),
        onError: saveFailed,
      },
    );
  };

  return (
    <Drawer
      open
      title={record ? t('deals.editTitle') : t('deals.new')}
      dirty={dirty}
      saveLabel={t('deals.save')}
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
      <SearchSelect
        label={t('field.organization')}
        value={values.organization_id}
        options={organizationOptions}
        noneLabel={t('select.noOrganization')}
        onChange={(v) => set('organization_id', v)}
        error={errors.organization_id}
      />
      <SearchSelect
        label={t('field.mainContact')}
        value={values.contact_id}
        options={contactOptions}
        noneLabel={t('select.noContact')}
        onChange={pickContact}
        error={errors.contact_id}
      />
      <Field id={stageId} label={t('field.stage')} required>
        <select
          id={stageId}
          className="input"
          value={values.stage}
          onChange={(e) => pickStage(e.target.value as Stage)}
        >
          {STAGES.map((s) => (
            <option key={s} value={s}>
              {stageLabel(s)}
            </option>
          ))}
        </select>
      </Field>
      <div className="form-row">
        <MoneyField
          label={t('field.value')}
          value={values.value}
          onChange={(v) => set('value', v)}
          required
          error={errors.value}
        />
        <PercentField
          label={t('field.probability')}
          value={values.probability}
          onChange={(v) => set('probability', v)}
          error={errors.probability}
        />
      </div>
      <DateField
        label={t('field.closeDate')}
        value={values.close_date}
        onChange={(v) => set('close_date', v)}
        error={errors.close_date}
      />
    </Drawer>
  );
}
