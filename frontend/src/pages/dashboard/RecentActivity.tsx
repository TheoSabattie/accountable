import { Link } from 'react-router';
import { Panel } from '../../components/Panel';
import { ActivityIcon } from '../../components/Timeline';
import { formatRelative } from '../../lib/format';
import type { TimelineEntry } from '../../lib/types';
import { activityTypeLabel, stageLabel, t } from '../../i18n';

/** The latest activities and stage changes across the app, newest first. */
export function RecentActivity({ entries }: { entries: TimelineEntry[] }) {
  return (
    <Panel title={t('dashboard.recent')} sub={t('dashboard.recentSub')}>
      {entries.length === 0 ? (
        <div className="empty">
          <p>{t('dashboard.noRecent')}</p>
        </div>
      ) : (
        <table className="recent">
          <thead>
            <tr>
              <th>{t('dashboard.whatHappened')}</th>
              <th>{t('dashboard.record')}</th>
              <th className="right">{t('dashboard.when')}</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => {
              const isStage = entry.kind === 'stage_change';
              const text = isStage
                ? t('activities.moved', {
                    from: stageLabel(entry.from_stage),
                    to: stageLabel(entry.to_stage),
                  })
                : entry.description;
              const record =
                entry.deal_id !== null && entry.deal_id !== undefined
                  ? { to: `/deals/${entry.deal_id}`, name: entry.deal_name }
                  : !isStage && entry.contact_id
                    ? { to: `/contacts/${entry.contact_id}`, name: entry.contact_name }
                    : null;
              return (
                <tr key={`${entry.kind}-${entry.id}`}>
                  <td>
                    <span className="what">
                      <ActivityIcon type={isStage ? 'stage_change' : entry.type} />
                      {!isStage && (
                        <span className="visually-hidden">{activityTypeLabel(entry.type)}: </span>
                      )}
                      <span className="what-text">{text}</span>
                    </span>
                  </td>
                  <td className="recent-record">
                    {record && <Link to={record.to}>{record.name}</Link>}
                  </td>
                  <td className="right muted">
                    <time dateTime={entry.at}>{formatRelative(entry.at)}</time>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </Panel>
  );
}
