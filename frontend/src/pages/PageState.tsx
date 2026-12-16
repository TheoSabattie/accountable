import { t } from '../i18n';
import { ApiError } from '../lib/api';

/** What a page shows while its data loads or if it can't be loaded. */
export function PageState({ error }: { error?: unknown }) {
  if (!error) return <p className="page-state muted">{t('common.loading')}</p>;
  const missing = error instanceof ApiError && error.status === 404;
  return (
    <p className="page-state" role="alert">
      {missing ? t('common.notFound') : t('common.loadFailed')}
    </p>
  );
}
