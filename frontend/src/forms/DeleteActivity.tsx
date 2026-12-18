import { ConfirmDialog } from '../components/ConfirmDialog';
import { useDeleteActivity } from '../lib/api';
import { formatDate, isoDate } from '../lib/format';
import type { Activity } from '../lib/types';
import { t, type MessageKey } from '../i18n';

type Props = {
  record: Activity;
  onClose: () => void;
  onDeleted: () => void;
  onError: (error: unknown) => void;
};

export function DeleteActivity({ record, onClose, onDeleted, onError }: Props) {
  const remove = useDeleteActivity();
  const date = formatDate(isoDate(new Date(record.occurred_at)));
  return (
    <ConfirmDialog
      open
      title={t('delete.activity.title', {
        type: t(`activityTypeInText.${record.type}` as MessageKey),
        date,
      })}
      confirmLabel={t('activities.delete')}
      busy={remove.isPending}
      onConfirm={() => remove.mutate({ id: record.id }, { onSuccess: onDeleted, onError })}
      onCancel={onClose}
    >
      <p>
        <strong>{record.description}</strong>
      </p>
      <p>{t('delete.activity.body')}</p>
    </ConfirmDialog>
  );
}
