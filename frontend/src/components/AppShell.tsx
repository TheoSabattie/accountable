import { Outlet, useLocation } from 'react-router';
import { useEffect } from 'react';
import { NavRail } from './NavRail';
import { useMeta } from '../lib/api';

export function AppShell() {
  const { pathname } = useLocation();
  useMeta();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return (
    <div className="app">
      <NavRail />
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
