import { useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ChoiceCards } from '../components/ChoiceCards';
import { useContactImpact, useDeleteContact } from '../lib/api';
import { t, tn } from '../i18n';
import { ImpactState } from './ImpactState';

type Props = {
  id: number;
  name: string;
  onClose: () => void;
  onDeleted: () => void;
  onError: (error: unknown) => void;
};

export function DeleteContact({ id, name, onClose, onDeleted, onError }: Props) {
  const impact = useContactImpact(id);
  const remove = useDeleteContact();
  const [choice, setChoice] = useState<'delete' | 'keep' | null>(null);
  const data = impact.data;
  const hasDeals = data ? data.deals > 0 : false;

  return (
    <ConfirmDialog
      open
      title={t('delete.contact.title', { name })}
      confirmLabel={t('contacts.delete')}
      disabled={!data || impact.isFetching || (hasDeals && choice === null)}
      busy={remove.isPending}
      onConfirm={() =>
        remove.mutate(
          { id, deals: hasDeals ? choice! : undefined },
          { onSuccess: onDeleted, onError },
        )
      }
      onCancel={onClose}
    >
      {!data ? (
        <ImpactState error={impact.error} />
      ) : (
        <>
          <p>
            {data.activities > 0
              ? t('delete.contact.activities', { activities: tn('n.activities', data.activities) })
              : t('delete.contact.noActivities')}
          </p>
          {hasDeals && (
            <>
              <p>{t('delete.contact.choice', { name, deals: tn('n.deals', data.deals) })}</p>
              <ChoiceCards
                label={t('delete.contact.title', { name })}
                value={choice}
                onChange={setChoice}
                choices={[
                  {
                    value: 'delete',
                    title: t('delete.contact.deleteDeals', { deals: tn('n.deals', data.deals) }),
                    detail: t('delete.contact.deleteDealsDetail', {
                      activities: tn('n.activities', data.activities_with_deals - data.activities),
                    }),
                  },
                  {
                    value: 'keep',
                    title: t('delete.contact.keepDeals', { deals: tn('n.deals', data.deals) }),
                    detail: t('delete.contact.keepDealsDetail'),
                  },
                ]}
              />
            </>
          )}
          <p>{t('delete.cantUndo')}</p>
        </>
      )}
    </ConfirmDialog>
  );
}
