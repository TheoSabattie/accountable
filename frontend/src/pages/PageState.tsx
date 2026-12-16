import { t } from '../i18n';
import { ApiError } from '../lib/api';

/** What a page shows while its data loads or if it can't be loaded. */
export function PageState({ error }: { error?: unknown }) {
  if (!error) return <p className="page-state muted">{t('common.loading')}</p>;
  // A 422 here means the id in the address isn't a number: no such record either.
  const missing = error instanceof ApiError && (error.status === 404 || error.status === 422);
  return (
    <p className="page-state" role="alert">
      {missing ? t('common.notFound') : t('common.loadFailed')}
    </p>
  );
}
