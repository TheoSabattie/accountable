import { Outlet, useLocation } from 'react-router';
import { useEffect } from 'react';
import { NavRail } from './NavRail';

export function AppShell() {
  const { pathname } = useLocation();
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
