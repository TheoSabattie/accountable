import { Link, useParams } from 'react-router';
import { PageHeader } from '../components/PageHeader';
import { Panel } from '../components/Panel';
import { StatusPill } from '../components/Pills';
import { useForms } from '../forms/FormsProvider';
import { useOrganization } from '../lib/api';
import { t, tn } from '../i18n';
import { PageState } from './PageState';
import { AddButton, DealRows, Details, RecordActions } from './RecordParts';
import { websiteUrl } from './Organizations';

export function OrganizationPage() {
  const id = Number(useParams().id);
  const organization = useOrganization(id);
  const { openForm, confirmDelete } = useForms();
  const back = {
    to: '/organizations',
    label: t('common.backTo', { section: t('organizations.title') }),
  };

  if (!organization.data) {
    return (
      <>
        <PageHeader title={t('organizations.title')} back={back} />
        <PageState error={organization.error} />
      </>
    );
  }
  const org = organization.data;

  return (
    <>
      <PageHeader title={org.name} back={back} subtitle={org.industry}>
        <RecordActions
          onEdit={() => openForm({ kind: 'organization', record: org })}
          onDelete={() =>
            confirmDelete(
              { kind: 'organization', id: org.id, name: org.name },
              { thenGoTo: '/organizations' },
            )
          }
          deleteLabel={t('common.delete')}
        />
      </PageHeader>
      <div className="record-layout">
        <Panel title={t('organizations.details')}>
          <Details
            items={[
              {
                label: t('field.website'),
                value: org.website && (
                  <a href={websiteUrl(org.website)} target="_blank" rel="noreferrer">
                    {org.website}
                  </a>
                ),
              },
              { label: t('field.industry'), value: org.industry },
              {
                label: t('field.notes'),
                value: org.notes && <span className="notes">{org.notes}</span>,
              },
            ]}
          />
        </Panel>
        <div className="record-main">
          <Panel
            title={t('organizations.contactsPanel')}
            sub={tn('n.contacts', org.contacts.length)}
            action={
              <AddButton
                label={t('contacts.new')}
                onClick={() => openForm({ kind: 'contact', defaults: { organization_id: org.id } })}
              />
            }
          >
            {org.contacts.length === 0 ? (
              <p className="empty-line">{t('organizations.noContacts')}</p>
            ) : (
              <ul className="record-rows">
                {org.contacts.map((contact) => (
                  <li key={contact.id}>
                    <Link to={`/contacts/${contact.id}`} className="record-row contact-row">
                      <span className="record-row-name">{contact.name}</span>
                      <span className="muted">{contact.job_title}</span>
                      <StatusPill status={contact.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel
            title={t('organizations.dealsPanel')}
            sub={tn('n.deals', org.deals.length)}
            action={
              <AddButton
                label={t('deals.new')}
                onClick={() => openForm({ kind: 'deal', defaults: { organization_id: org.id } })}
              />
            }
          >
            <DealRows deals={org.deals} empty={t('organizations.noDeals')} />
          </Panel>
        </div>
      </div>
    </>
  );
}
