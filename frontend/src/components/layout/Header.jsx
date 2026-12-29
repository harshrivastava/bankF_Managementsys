import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Avatar from '../ui/Avatar';
import { RoleBadge } from '../ui/Badge';

function resolvePageTitle(pathname) {
  if (pathname === '/') return 'Dashboard';
  if (pathname === '/customers') return 'Customers';
  if (pathname === '/customers/new') return 'New Customer';
  if (/^\/customers\/\d+\/edit$/.test(pathname)) return 'Edit Customer';
  if (/^\/customers\/\d+$/.test(pathname)) return 'Customer Details';
  if (pathname === '/accounts') return 'Accounts';
  if (pathname === '/accounts/new') return 'Open Account';
  if (/^\/accounts\/\d+\/edit$/.test(pathname)) return 'Edit Account';
  if (/^\/accounts\/\d+$/.test(pathname)) return 'Account Details';
  if (pathname === '/transactions') return 'Transactions';
  if (pathname === '/transactions/new') return 'Record Transaction';
  if (/^\/transactions\/\d+$/.test(pathname)) return 'Transaction Details';
  if (pathname === '/fraud-alerts') return 'Fraud Alerts';
  if (/^\/fraud-alerts\/\d+$/.test(pathname)) return 'Alert Investigation';
  if (pathname === '/users') return 'User Management';
  if (pathname === '/settings') return 'Settings';
  return 'AegisBank';
}

export default function Header({ collapsed, onMenuClick, onToggleCollapse, pendingCount }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const menuRef = useRef(null);

  // Close the profile menu on route change, outside click or Escape.
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false);
    };
    const handleKey = (event) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setSigningOut(false);
      setMenuOpen(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-line bg-white/95 px-4 backdrop-blur sm:gap-3 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={onMenuClick}
        className="-ml-1 rounded-lg p-2 text-slate-600 transition-colors hover:bg-slate-100 lg:hidden"
        aria-label="Open navigation"
      >
        <Menu size={20} />
      </button>

      <button
        type="button"
        onClick={onToggleCollapse}
        className="hidden rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-ink lg:inline-flex"
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {collapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
      </button>

      <h1 className="truncate text-[15px] font-semibold text-ink">
        {resolvePageTitle(location.pathname)}
      </h1>

      <div className="ml-auto flex items-center gap-1 sm:gap-2.5">
        {/* Pending alert notifications */}
        <Link
          to="/fraud-alerts?status=Pending"
          className="inline-flex h-9 items-center gap-2 rounded-lg px-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-ink"
          title={
            pendingCount === null
              ? 'Checking pending fraud alerts…'
              : pendingCount > 0
                ? `${pendingCount} pending fraud alert${pendingCount === 1 ? '' : 's'}`
                : 'No pending fraud alerts'
          }
          aria-label={
            pendingCount === null
              ? 'Pending fraud alerts: loading'
              : `Pending fraud alerts: ${pendingCount}`
          }
        >
          <span className="relative inline-flex">
            <Bell size={18} strokeWidth={1.9} aria-hidden="true" />
            {pendingCount > 0 && (
              <span
                className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-warning ring-2 ring-white"
                aria-hidden="true"
              />
            )}
          </span>
          <span className="hidden text-xs font-medium text-slate-500 md:inline">
            {pendingCount === null
              ? 'Checking alerts…'
              : pendingCount > 0
                ? `${pendingCount} pending alert${pendingCount === 1 ? '' : 's'}`
                : 'No pending alerts'}
          </span>
          {pendingCount > 0 && (
            <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[11px] leading-4 font-semibold text-amber-800 tabular-nums md:hidden">
              {pendingCount}
            </span>
          )}
        </Link>

        <span className="hidden h-6 w-px bg-line sm:block" aria-hidden="true" />

        {/* Profile dropdown */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((current) => !current)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            className="flex items-center gap-2.5 rounded-lg p-1 transition-colors hover:bg-slate-100 sm:pr-2"
          >
            <Avatar name={user?.full_name} size="sm" />
            <span className="hidden min-w-0 text-left md:block">
              <span className="block max-w-[150px] truncate text-[13px] leading-4 font-semibold text-ink">
                {user?.full_name}
              </span>
              <span className="block text-[11px] leading-4 font-medium text-slate-500">
                {user?.role === 'ADMIN' ? 'Administrator' : 'Staff'}
              </span>
            </span>
            <ChevronDown
              size={15}
              className={`hidden text-slate-400 transition-transform md:block ${
                menuOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-64 overflow-hidden rounded-xl border border-line bg-white shadow-pop"
            >
              <div className="border-b border-line px-4 py-3.5">
                <div className="flex items-center gap-3">
                  <Avatar name={user?.full_name} size="md" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{user?.full_name}</p>
                    <p className="truncate text-xs text-slate-500">{user?.email}</p>
                  </div>
                </div>
                <div className="mt-3">
                  <RoleBadge role={user?.role} />
                </div>
              </div>
              <div className="p-1.5">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => navigate('/settings')}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-slate-700 transition-colors hover:bg-slate-50"
                >
                  <Settings size={16} className="text-slate-400" aria-hidden="true" />
                  Profile &amp; Settings
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleLogout}
                  disabled={signingOut}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-danger transition-colors hover:bg-red-50 disabled:opacity-60"
                >
                  <LogOut size={16} aria-hidden="true" />
                  {signingOut ? 'Signing out…' : 'Sign out'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
