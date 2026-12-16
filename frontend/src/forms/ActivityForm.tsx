import { Link } from 'react-router';
import { Drawer } from '../components/Drawer';
import { TextArea } from '../components/fields/TextArea';
import { Segmented } from '../components/fields/Segmented';
import { DateField } from '../components/fields/DateField';
import { DateTimeField, parseTime } from '../components/fields/DateTimeField';
import { useSaveActivity } from '../lib/api';
import { formatDate, isoDate } from '../lib/format';
import { parseDate } from '../lib/parse';
import { ACTIVITY_TYPES, type Activity, type ActivityType } from '../lib/types';
import { activityTypeLabel, t } from '../i18n';
import { useFormState, useSaveFailed } from './useFormState';

export type ActivityLink = {
  contact?: { id: number; name: string } | null;
  deal?: { id: number; name: string } | null;
};

type Props = {
  record?: Activity;
  link: ActivityLink;
  onClose: () => void;
  onSaved: (saved: Activity) => void;
};

const pad = (n: number) => String(n).padStart(2, '0');

export function ActivityForm({ record, link, onClose, onSaved }: Props) {
  const when = record ? new Date(record.occurred_at) : new Date();
  const { values, set, dirty, errors, setErrors } = useFormState({
    type: (record?.type ?? 'note') as ActivityType,
    description: record?.description ?? '',
    date: formatDate(isoDate(when)),
    time: `${pad(when.getHours())}:${pad(when.getMinutes())}`,
    follow_up_date: formatDate(record?.follow_up_date ?? null),
    follow_up_done: record?.follow_up_done ?? false,
  });
  // The date and the time share one error, sent back as `occurred_at`:
  // changing either clears it, like any other field.
  const setWhen = (field: 'date' | 'time', value: string) => {
    set(field, value);
    setErrors((e) => ({ ...e, occurred_at: undefined }));
  };
  const save = useSaveActivity();
  const saveFailed = useSaveFailed(setErrors, ['description', 'occurred_at', 'follow_up_date']);

  const submit = () => {
    const found: Record<string, string> = {};
    if (!values.description.trim()) found.description = 'required';
    const day = parseDate(values.date);
    const time = parseTime(values.time);
    if (!values.date.trim()) found.occurred_at = 'required';
    else if (!day) found.occurred_at = 'invalid_date';
    else if (!time) found.occurred_at = 'invalid_time';
    const followUp = values.follow_up_date.trim() ? parseDate(values.follow_up_date) : null;
    if (followUp === undefined) found.follow_up_date = 'invalid_date';
    if (Object.keys(found).length) return setErrors(found);

    const [y, m, d] = day!.split('-').map(Number);
    const occurredAt = new Date(y, m - 1, d, time![0], time![1]).toISOString();
    save.mutate(
      {
        id: record?.id,
        input: {
          type: values.type,
          description: values.description.trim(),
          occurred_at: occurredAt,
          follow_up_date: followUp ?? null,
          follow_up_done: followUp ? values.follow_up_done : false,
          ...(record ? {} : { contact_id: link.contact?.id ?? null, deal_id: link.deal?.id ?? null }),
        },
      },
      {
        onSuccess: onSaved,
        onError: saveFailed,
      },
    );
  };

  const linkedTo = record
    ? [
        record.deal_id && { to: `/deals/${record.deal_id}`, name: record.deal_name },
        record.contact_id && { to: `/contacts/${record.contact_id}`, name: record.contact_name },
      ]
    : [
        link.deal && { to: `/deals/${link.deal.id}`, name: link.deal.name },
        link.contact && { to: `/contacts/${link.contact.id}`, name: link.contact.name },
      ];

  return (
    <Drawer
      open
      title={record ? t('activities.editTitle') : t('activities.newTitle')}
      dirty={dirty}
      saveLabel={t('activities.save')}
      saving={save.isPending}
      onSubmit={submit}
      onClose={onClose}
    >
      <div className="field">
        <div className="field-label">
          <span>{t('field.linkedTo')}</span>
        </div>
        <p className="readonly-link">
          {linkedTo
            .filter(Boolean)
            .map((item, i) =>
              item ? (
                <span key={item.to}>
                  {i > 0 && ' · '}
                  <Link to={item.to}>{item.name}</Link>
                </span>
              ) : null,
            )}
        </p>
      </div>
      <Segmented
        label={t('field.type')}
        required
        value={values.type}
        options={ACTIVITY_TYPES.map((type) => ({ value: type, label: activityTypeLabel(type) }))}
        onChange={(v) => set('type', v)}
      />
      <TextArea
        label={t('field.description')}
        value={values.description}
        onChange={(v) => set('description', v)}
        required
        error={errors.description}
      />
      <DateTimeField
        label={t('field.when')}
        required
        date={values.date}
        time={values.time}
        onDateChange={(v) => setWhen('date', v)}
        onTimeChange={(v) => setWhen('time', v)}
        error={errors.occurred_at}
      />
      <DateField
        label={t('field.followUp')}
        value={values.follow_up_date}
        onChange={(v) => set('follow_up_date', v)}
        error={errors.follow_up_date}
      />
      {values.follow_up_date.trim() && (
        <label className="checkbox">
          <input type="checkbox" checked={values.follow_up_done} onChange={(e) => set('follow_up_done', e.target.checked)} />
          {t('field.done')}
        </label>
      )}
    </Drawer>
  );
}
