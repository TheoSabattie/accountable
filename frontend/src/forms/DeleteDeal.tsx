import { ConfirmDialog } from '../components/ConfirmDialog';
import { useDealImpact, useDeleteDeal } from '../lib/api';
import { t, tn } from '../i18n';
import { ImpactState } from './ImpactState';

type Props = {
  id: number;
  name: string;
  onClose: () => void;
  onDeleted: () => void;
  onError: (error: unknown) => void;
};

export function DeleteDeal({ id, name, onClose, onDeleted, onError }: Props) {
  const impact = useDealImpact(id);
  const remove = useDeleteDeal();
  return (
    <ConfirmDialog
      open
      title={t('delete.title', { name })}
      confirmLabel={t('deals.delete')}
      disabled={!impact.data || impact.isFetching}
      busy={remove.isPending}
      onConfirm={() => remove.mutate({ id }, { onSuccess: onDeleted, onError })}
      onCancel={onClose}
    >
      {impact.data ? (
        <p>{t('delete.deal.body', { activities: tn('n.activities', impact.data.activities) })}</p>
      ) : (
        <ImpactState error={impact.error} />
      )}
      <p>{t('delete.cantUndo')}</p>
    </ConfirmDialog>
  );
}
