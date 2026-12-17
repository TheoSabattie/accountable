import { Link, useParams } from 'react-router';
import { NotebookPen } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { Panel } from '../components/Panel';
import { StatusPill } from '../components/Pills';
import { Timeline } from '../components/Timeline';
import { useForms } from '../forms/FormsProvider';
import { useContact } from '../lib/api';
import { t, tn } from '../i18n';
import { PageState } from './PageState';
import { AddButton, DealRows, Details, RecordActions } from './RecordParts';

export function ContactPage() {
  const id = Number(useParams().id);
  const contact = useContact(id);
  const { openForm, confirmDelete } = useForms();
  const back = { to: '/contacts', label: t('common.backTo', { section: t('contacts.title') }) };

  if (!contact.data) {
    return (
      <>
        <PageHeader title={t('contacts.title')} back={back} />
        <PageState error={contact.error} />
      </>
    );
  }
  const person = contact.data;
  const subtitle = [person.job_title, person.organization_name].filter(Boolean).join(' · ');

  return (
    <>
      <PageHeader
        title={person.name}
        back={back}
        subtitle={subtitle}
        badges={<StatusPill status={person.status} />}
      >
        <RecordActions
          onEdit={() => openForm({ kind: 'contact', record: person })}
          onDelete={() =>
            confirmDelete(
              { kind: 'contact', id: person.id, name: person.name },
              { thenGoTo: '/contacts' },
            )
          }
          deleteLabel={t('common.delete')}
        />
      </PageHeader>
      <div className="record-layout">
        <Panel title={t('contacts.details')}>
          <Details
            items={[
              {
                label: t('field.email'),
                value: person.email && <a href={`mailto:${person.email}`}>{person.email}</a>,
              },
              {
                label: t('field.phone'),
                value: person.phone && <span className="mono">{person.phone}</span>,
              },
              { label: t('field.jobTitle'), value: person.job_title },
              {
                label: t('field.organization'),
                value: person.organization_id && (
                  <Link to={`/organizations/${person.organization_id}`}>
                    {person.organization_name}
                  </Link>
                ),
              },
              { label: t('field.status'), value: <StatusPill status={person.status} /> },
            ]}
          />
        </Panel>
        <div className="record-main">
          <Panel
            title={t('contacts.dealsPanel')}
            sub={tn('n.deals', person.deals.length)}
            action={
              <AddButton
                label={t('deals.new')}
                onClick={() =>
                  openForm({
                    kind: 'deal',
                    defaults: { contact_id: person.id, organization_id: person.organization_id },
                  })
                }
              />
            }
          >
            <DealRows deals={person.deals} empty={t('contacts.noDeals')} />
          </Panel>
          <Panel
            title={t('activities.timeline')}
            action={
              <button
                type="button"
                className="btn btn-primary"
                onClick={() =>
                  openForm({
                    kind: 'activity',
                    link: { contact: { id: person.id, name: person.name } },
                  })
                }
              >
                <NotebookPen aria-hidden="true" />
                {t('activities.log')}
              </button>
            }
          >
            <Timeline entries={person.timeline} showDeals />
          </Panel>
        </div>
      </div>
    </>
  );
}
