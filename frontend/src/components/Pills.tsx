import { stageLabel, statusLabel, t } from '../i18n';
import type { Stage, Status } from '../lib/types';

export function StagePill({ stage }: { stage: Stage }) {
  return (
    <span className={`pill stage-pill stage-${stage}`}>
      <span className="pill-dot" aria-hidden="true" />
      {stageLabel(stage)}
    </span>
  );
}

export function StatusPill({ status }: { status: Status }) {
  return <span className={`pill status-pill status-${status}`}>{statusLabel(status)}</span>;
}

export function LatePill() {
  return <span className="pill late-pill">{t('late')}</span>;
}

export function Avatar({ name }: { name: string | null }) {
  if (!name) return null;
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
  return (
    <span className="avatar" title={name} aria-label={name}>
      {initials}
    </span>
  );
}
