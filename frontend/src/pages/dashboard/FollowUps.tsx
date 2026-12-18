import { useId, useState } from 'react';
import { Link } from 'react-router';
import { Panel } from '../../components/Panel';
import { ActivityIcon } from '../../components/Timeline';
import { useToast } from '../../components/Toast';
import { useSaveActivity } from '../../lib/api';
import { formatDate } from '../../lib/format';
import type { Activity, Dashboard } from '../../lib/types';
import { t } from '../../i18n';

function FollowUpRow({ activity, overdue }: { activity: Activity; overdue: boolean }) {
  const save = useSaveActivity();
  const toast = useToast();
  const [leaving, setLeaving] = useState(false);
  const record = activity.deal_id
    ? { to: `/deals/${activity.deal_id}`, name: activity.deal_name }
    : { to: `/contacts/${activity.contact_id}`, name: activity.contact_name };

  const markDone = () => {
    setLeaving(true);
    save.mutate(
      { id: activity.id, input: { follow_up_done: true } },
      {
        onSuccess: () => toast(t('activities.doneToast')),
        onError: () => {
          setLeaving(false);
          toast(t('common.saveFailed'), 'error');
        },
      },
    );
  };

  return (
    <li className={`follow-up${leaving ? ' leaving' : ''}`}>
      <input
        type="checkbox"
        className="follow-up-check"
        checked={leaving}
        disabled={leaving}
        onChange={markDone}
        aria-label={t('dashboard.markDone', { description: activity.description })}
      />
      <ActivityIcon type={activity.type} />
      <span className="follow-up-text">
        {activity.description}
        {record.name && (
          <>
            {' · '}
            <Link to={record.to}>{record.name}</Link>
          </>
        )}
      </span>
      <span className={`follow-up-date mono${overdue ? ' late-text' : ''}`}>
        {formatDate(activity.follow_up_date)}
      </span>
    </li>
  );
}

/** Overdue, Today and Next 14 days always show, with their count, even at 0 (spec §6.2). */
function Group({ title, items, overdue }: { title: string; items: Activity[]; overdue?: boolean }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="follow-up-group">
      <h3 id={id} className="group-title">
        {title}{' '}
        <span className={`badge mono${overdue && items.length > 0 ? ' red' : ''}`}>
          {items.length}
        </span>
      </h3>
      {items.length > 0 && (
        <ul>
          {items.map((a) => (
            <FollowUpRow key={a.id} activity={a} overdue={!!overdue} />
          ))}
        </ul>
      )}
    </div>
  );
}

/** Follow-ups not done, grouped by when they are due (R7, concern 14). */
export function FollowUps({ data }: { data: Dashboard['follow_ups'] }) {
  const [showLater, setShowLater] = useState(false);
  const toDo =
    data.overdue.length + data.today.length + data.next_14_days.length + data.later.length;
  return (
    <Panel
      title={t('dashboard.followUps')}
      sub={t('dashboard.toDo', { count: toDo })}
      action={
        data.later.length > 0 && (
          <button type="button" className="link-button" onClick={() => setShowLater((s) => !s)}>
            {showLater ? t('dashboard.hideLater') : t('dashboard.showLater')}
          </button>
        )
      }
    >
      <div className="follow-ups">
        <Group title={t('dashboard.overdue')} items={data.overdue} overdue />
        <Group title={t('dashboard.today')} items={data.today} />
        <Group title={t('dashboard.next14')} items={data.next_14_days} />
        {showLater && data.later.length > 0 && (
          <Group title={t('dashboard.later')} items={data.later} />
        )}
      </div>
      {toDo === 0 && <p className="muted">{t('dashboard.noFollowUps')}</p>}
    </Panel>
  );
}
