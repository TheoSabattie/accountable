import { NavLink } from 'react-router';
import { Building2, CircleDollarSign, Columns3, LayoutDashboard, Users } from 'lucide-react';
import { t } from '../i18n';
import { ModeToggle } from './ModeToggle';

const items = [
  { to: '/', label: t('nav.dashboard'), icon: LayoutDashboard, end: true },
  { to: '/pipeline', label: t('nav.pipeline'), icon: Columns3 },
  { to: '/deals', label: t('nav.deals'), icon: CircleDollarSign },
  { to: '/contacts', label: t('nav.contacts'), icon: Users },
  { to: '/organizations', label: t('nav.organizations'), icon: Building2 },
];

export function NavRail() {
  return (
    <div className="rail-track">
      <nav className="rail" aria-label={t('nav.label')}>
        <div className="rail-logo" aria-label={t('app.name')} role="img">
          A
        </div>
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => `rail-item${isActive ? ' on' : ''}`}
          >
            <Icon aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
        <ModeToggle />
      </nav>
    </div>
  );
}
