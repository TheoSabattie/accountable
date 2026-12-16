import { ConfirmDialog } from '../components/ConfirmDialog';
import { useDealImpact, useDeleteDeal } from '../lib/api';
import { t, tn } from '../i18n';

type Props = { id: number; name: string; onClose: () => void; onDeleted: () => void; onError: () => void };

export function DeleteDeal({ id, name, onClose, onDeleted, onError }: Props) {
  const impact = useDealImpact(id);
  const remove = useDeleteDeal();
  return (
    <ConfirmDialog
      open
      title={t('delete.title', { name })}
      confirmLabel={t('deals.delete')}
      disabled={!impact.data}
      busy={remove.isPending}
      onConfirm={() => remove.mutate({ id }, { onSuccess: onDeleted, onError })}
      onCancel={onClose}
    >
      <p>
        {impact.data
          ? t('delete.deal.body', { activities: tn('n.activities', impact.data.activities) })
          : t('delete.loading')}
      </p>
      <p>{t('delete.cantUndo')}</p>
    </ConfirmDialog>
  );
}
