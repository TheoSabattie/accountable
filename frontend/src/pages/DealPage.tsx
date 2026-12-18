import { Link, useParams } from 'react-router';
import { NotebookPen } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { Panel } from '../components/Panel';
import { LatePill, StagePill } from '../components/Pills';
import { StageStepper } from '../components/StageStepper';
import { Timeline } from '../components/Timeline';
import { useForms } from '../forms/FormsProvider';
import { useDeal } from '../lib/api';
import { formatDate, formatMoney, formatPercent } from '../lib/format';
import { t } from '../i18n';
import { PageState } from './PageState';
import { Details, RecordActions } from './RecordParts';

export function DealPage() {
  const id = Number(useParams().id);
  const deal = useDeal(id);
  const { openForm, confirmDelete } = useForms();
  const back = { to: '/deals', label: t('common.backTo', { section: t('deals.title') }) };

  if (!deal.data) {
    return (
      <>
        <PageHeader title={t('deals.title')} back={back} />
        <PageState error={deal.error} />
      </>
    );
  }
  const d = deal.data;

  return (
    <>
      <PageHeader
        title={d.name}
        back={back}
        subtitle={d.organization_name}
        badges={
          <>
            <StagePill stage={d.stage} />
            {d.is_late && <LatePill />}
          </>
        }
      >
        <RecordActions
          onEdit={() => openForm({ kind: 'deal', record: d })}
          onDelete={() =>
            confirmDelete({ kind: 'deal', id: d.id, name: d.name }, { thenGoTo: '/deals' })
          }
          deleteLabel={t('common.delete')}
        />
      </PageHeader>

      <section className="panel summary-strip" aria-label={t('deals.details')}>
        <div className="figure">
          <span className="figure-label">{t('field.value')}</span>
          <span className="figure-value mono">{formatMoney(d.value_cents)}</span>
        </div>
        <div className="figure">
          <span className="figure-label">{t('field.probability')}</span>
          <span className="figure-value mono">{formatPercent(d.probability)}</span>
        </div>
        <div className="figure">
          <span className="figure-label">{t('field.expectedRevenue')}</span>
          <span className="figure-value mono">{formatMoney(d.expected_revenue_cents)}</span>
        </div>
        <div className="figure">
          <span className="figure-label">{t('field.closeDate')}</span>
          <span className={`figure-value mono${d.is_late ? ' late-text' : ''}`}>
            {d.close_date ? (
              formatDate(d.close_date)
            ) : (
              <span className="muted">{t('common.noDate')}</span>
            )}
            {d.is_late && <LatePill />}
          </span>
        </div>
        <div className="summary-stepper">
          <StageStepper deal={d} />
        </div>
      </section>

      <div className="record-layout">
        <Panel title={t('deals.details')}>
          <Details
            items={[
              {
                label: t('field.organization'),
                value: d.organization_id ? (
                  <Link to={`/organizations/${d.organization_id}`}>{d.organization_name}</Link>
                ) : (
                  <span className="muted">{t('common.none')}</span>
                ),
              },
              {
                label: t('field.mainContact'),
                value: d.contact_id ? (
                  <Link to={`/contacts/${d.contact_id}`}>{d.contact_name}</Link>
                ) : (
                  <span className="muted">{t('common.none')}</span>
                ),
              },
              { label: t('field.stage'), value: <StagePill stage={d.stage} /> },
            ]}
          />
        </Panel>
        <div className="record-main">
          <Panel
            title={t('activities.timeline')}
            action={
              <button
                type="button"
                className="btn btn-primary"
                onClick={() =>
                  openForm({
                    kind: 'activity',
                    link: {
                      deal: { id: d.id, name: d.name },
                      contact: d.contact_id
                        ? { id: d.contact_id, name: d.contact_name ?? '' }
                        : null,
                    },
                  })
                }
              >
                <NotebookPen aria-hidden="true" />
                {t('activities.log')}
              </button>
            }
          >
            <Timeline entries={d.timeline} />
          </Panel>
        </div>
      </div>
    </>
  );
}
