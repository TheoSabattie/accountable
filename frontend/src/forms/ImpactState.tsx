import { t } from '../i18n';
import { ApiError } from '../lib/api';

/** What a delete dialog says while it checks the linked records, or if it can't. */
export function ImpactState({ error }: { error: unknown }) {
  if (!error) return <p>{t('delete.loading')}</p>;
  const missing = error instanceof ApiError && error.status === 404;
  return <p role="alert">{missing ? t('common.notFound') : t('delete.checkFailed')}</p>;
}
