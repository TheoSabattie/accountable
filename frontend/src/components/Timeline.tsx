import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router';
import {
  ArrowRight,
  Check,
  FileText,
  Mail,
  MoreHorizontal,
  Pencil,
  Phone,
  Trash2,
} from 'lucide-react';
import { useForms } from '../forms/FormsProvider';
import { useSaveActivity } from '../lib/api';
import { formatDate, formatDateTime, todayIso } from '../lib/format';
import type { Activity, TimelineEntry } from '../lib/types';
import { activityTypeLabel, stageLabel, t } from '../i18n';
import { useToast } from './Toast';

const ICONS = { note: FileText, call: Phone, email: Mail };

export function ActivityIcon({ type }: { type: Activity['type'] | 'stage_change' }) {
  const Icon = type === 'stage_change' ? ArrowRight : ICONS[type];
  return (
    <span className={`entry-icon icon-${type}`} aria-hidden="true">
      <Icon />
    </span>
  );
}

/** The follow-up chip: Raspberry when overdue, struck through when done. */
export function FollowUpChip({ activity }: { activity: Activity }) {
  if (!activity.follow_up_date) return null;
  const date = formatDate(activity.follow_up_date);
  const overdue = !activity.follow_up_done && activity.follow_up_date < todayIso();
  return (
    <span className={`chip${overdue ? ' overdue' : ''}${activity.follow_up_done ? ' done' : ''}`}>
      {activity.follow_up_done
        ? t('activities.followUpDone', { date })
        : t('activities.followUpChip', { date })}
    </span>
  );
}

function ActivityMenu({ activity }: { activity: Activity }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { openForm, confirmDelete } = useForms();

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const closeOnEscape = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Escape') setOpen(false);
  };

  return (
    <div className="menu" ref={ref}>
      <button
        type="button"
        className="icon-button"
        aria-label={t('activities.menu')}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={closeOnEscape}
      >
        <MoreHorizontal aria-hidden="true" />
      </button>
      {open && (
        <div className="menu-list" role="menu" tabIndex={-1} onKeyDown={closeOnEscape}>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              openForm({ kind: 'activity', record: activity });
            }}
          >
            <Pencil aria-hidden="true" />
            {t('common.edit')}
          </button>
          <button
            type="button"
            role="menuitem"
            className="danger"
            onClick={() => {
              setOpen(false);
              confirmDelete({ kind: 'activity', record: activity });
            }}
          >
            <Trash2 aria-hidden="true" />
            {t('common.delete')}
          </button>
        </div>
      )}
    </div>
  );
}

type Props = {
  entries: TimelineEntry[];
  /** Show which deal each entry comes from (on a contact's timeline). */
  showDeals?: boolean;
};

export function Timeline({ entries, showDeals }: Props) {
  const save = useSaveActivity();
  const toast = useToast();

  if (entries.length === 0) return <p className="empty-line">{t('activities.emptyTimeline')}</p>;

  return (
    <ol className="timeline">
      {entries.map((entry) => {
        const dealLink =
          showDeals && entry.deal_id ? (
            <Link to={`/deals/${entry.deal_id}`} className="entry-deal">
              {entry.deal_name}
            </Link>
          ) : null;
        if (entry.kind === 'stage_change') {
          return (
            <li key={`s${entry.id}`} className="entry">
              <ActivityIcon type="stage_change" />
              <div className="entry-body">
                <p className="entry-text">
                  {t('activities.moved', {
                    from: stageLabel(entry.from_stage),
                    to: stageLabel(entry.to_stage),
                  })}
                </p>
                <p className="entry-meta">
                  <time className="mono" dateTime={entry.changed_at}>
                    {formatDateTime(entry.changed_at)}
                  </time>
                  {dealLink}
                </p>
              </div>
            </li>
          );
        }
        const pending = entry.follow_up_date && !entry.follow_up_done;
        return (
          <li key={`a${entry.id}`} className="entry">
            <ActivityIcon type={entry.type} />
            <div className="entry-body">
              <p className="entry-text">
                <span className="visually-hidden">{activityTypeLabel(entry.type)}: </span>
                {entry.description}
              </p>
              <p className="entry-meta">
                <time className="mono" dateTime={entry.occurred_at}>
                  {formatDateTime(entry.occurred_at)}
                </time>
                {dealLink}
                <FollowUpChip activity={entry} />
                {pending && (
                  <button
                    type="button"
                    className="link-button mark-done"
                    onClick={() =>
                      save.mutate(
                        { id: entry.id, input: { follow_up_done: true } },
                        {
                          onSuccess: () => toast(t('activities.doneToast')),
                          onError: () => toast(t('common.saveFailed'), 'error'),
                        },
                      )
                    }
                  >
                    <Check aria-hidden="true" />
                    {t('activities.markDone')}
                  </button>
                )}
              </p>
            </div>
            <ActivityMenu activity={entry} />
          </li>
        );
      })}
    </ol>
  );
}
