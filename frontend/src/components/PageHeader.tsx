import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowLeft } from 'lucide-react';

type Props = {
  title: string;
  subtitle?: ReactNode;
  back?: { to: string; label: string };
  badges?: ReactNode;
  children?: ReactNode;
};

export function PageHeader({ title, subtitle, back, badges, children }: Props) {
  return (
    <header className="page-header">
      <div className="page-header-text">
        {back && (
          <Link to={back.to} className="back-link">
            <ArrowLeft aria-hidden="true" />
            {back.label}
          </Link>
        )}
        <div className="page-title-row">
          <h1>{title}</h1>
          {badges}
        </div>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {children && <div className="page-actions">{children}</div>}
    </header>
  );
}
