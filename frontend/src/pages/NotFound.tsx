import { Link } from 'react-router';
import { PageHeader } from '../components/PageHeader';
import { t } from '../i18n';

export function NotFound() {
  return (
    <>
      <PageHeader title={t('common.notFound')} />
      <p>
        <Link to="/">{t('common.backTo', { section: t('nav.dashboard') })}</Link>
      </p>
    </>
  );
}
