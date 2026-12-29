import { useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Header from '../components/layout/Header';
import { dashboardApi } from '../services';

const COLLAPSE_KEY = 'aegis.sidebar.collapsed';

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === '1');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pendingCount, setPendingCount] = useState(null);
  const location = useLocation();

  const toggleCollapsed = () => {
    setCollapsed((current) => {
      const next = !current;
      localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0');
      return next;
    });
  };

  const refreshNotifications = useCallback(() => {
    dashboardApi
      .notifications()
      .then(({ data }) => setPendingCount(data.pending_alerts || 0))
      .catch(() => {
        // The indicator is non-critical; keep the last known value on failure.
      });
  }, []);

  // Refresh the pending-alert indicator on navigation and when a page asks for it.
  useEffect(() => {
    refreshNotifications();
  }, [location.pathname, refreshNotifications]);

  useEffect(() => {
    const handler = () => refreshNotifications();
    window.addEventListener('notifications:refresh', handler);
    return () => window.removeEventListener('notifications:refresh', handler);
  }, [refreshNotifications]);

  // Scroll to top on page change.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-canvas">
      <Sidebar
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        pendingCount={pendingCount}
      />

      <div
        className={`flex min-h-screen flex-col transition-[padding] duration-200 ease-out ${
          collapsed ? 'lg:pl-[76px]' : 'lg:pl-64'
        }`}
      >
        <Header
          collapsed={collapsed}
          onMenuClick={() => setMobileOpen(true)}
          onToggleCollapse={toggleCollapsed}
          pendingCount={pendingCount}
        />

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
          <Outlet />
        </main>

        <footer className="mx-auto w-full max-w-[1440px] px-4 pb-6 text-xs text-slate-400 sm:px-6 lg:px-8">
          AegisBank Fraud Detection Console · Simulated banking environment for monitoring and
          review.
        </footer>
      </div>
    </div>
  );
}
