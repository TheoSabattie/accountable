import { useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ChoiceCards } from '../components/ChoiceCards';
import { useDeleteOrganization, useOrganizationImpact } from '../lib/api';
import { t, tn } from '../i18n';
import { ImpactState } from './ImpactState';

type Props = {
  id: number;
  name: string;
  onClose: () => void;
  onDeleted: () => void;
  onError: (error: unknown) => void;
};

export function DeleteOrganization({ id, name, onClose, onDeleted, onError }: Props) {
  const impact = useOrganizationImpact(id);
  const remove = useDeleteOrganization();
  const [mode, setMode] = useState<'all' | 'keep' | null>(null);
  const linked = impact.data ? impact.data.contacts + impact.data.deals > 0 : false;

  const confirm = () =>
    remove.mutate({ id, mode: linked ? mode! : undefined }, { onSuccess: onDeleted, onError });

  return (
    <ConfirmDialog
      open
      title={t('delete.organization.title', { name })}
      confirmLabel={t('organizations.delete')}
      disabled={!impact.data || impact.isFetching || (linked && mode === null)}
      busy={remove.isPending}
      onConfirm={confirm}
      onCancel={onClose}
    >
      {!impact.data ? (
        <ImpactState error={impact.error} />
      ) : !linked ? (
        <p>{t('delete.cantUndo')}</p>
      ) : (
        <>
          <p>{t('delete.organization.intro', { name })}</p>
          <ChoiceCards
            label={t('delete.organization.title', { name })}
            value={mode}
            onChange={setMode}
            choices={[
              {
                value: 'all',
                title: t('delete.organization.all', { name }),
                detail: (
                  <>
                    {t('delete.organization.allDetail', {
                      contacts: tn('n.contacts', impact.data.contacts),
                      deals: tn('n.deals', impact.data.deals),
                      activities: tn('n.activities', impact.data.activities),
                    })}
                    {impact.data.deals_kept_without_contact.length > 0 && (
                      <>
                        {' '}
                        {t('delete.organization.allElsewhere', {
                          deals: impact.data.deals_kept_without_contact
                            .map((d) => d.name)
                            .join(', '),
                        })}
                      </>
                    )}
                  </>
                ),
              },
              {
                value: 'keep',
                title: t('delete.organization.keep', { name }),
                detail: t('delete.organization.keepDetail'),
              },
            ]}
          />
          <p>{t('delete.cantUndo')}</p>
        </>
      )}
    </ConfirmDialog>
  );
}
