import { Link, NavLink } from 'react-router-dom';
import {
  ArrowLeftRight,
  Landmark,
  LayoutDashboard,
  Settings,
  ShieldAlert,
  ShieldCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function Sidebar({ collapsed, mobileOpen, onClose, pendingCount }) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const sections = [
    {
      label: 'Operations',
      items: [
        { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
        { to: '/customers', label: 'Customers', icon: Users },
        { to: '/accounts', label: 'Accounts', icon: Landmark },
        { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
        { to: '/fraud-alerts', label: 'Fraud Alerts', icon: ShieldAlert, key: 'alerts' },
      ],
    },
    ...(isAdmin
      ? [
          {
            label: 'Administration',
            items: [{ to: '/users', label: 'User Management', icon: UserCog }],
          },
        ]
      : []),
    {
      label: 'Account',
      items: [{ to: '/settings', label: 'Settings', icon: Settings }],
    },
  ];

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Main navigation"
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-primary text-slate-300 transition-[transform,width] duration-200 ease-out lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'lg:w-[76px]' : 'lg:w-64'}`}
      >
        {/* Brand */}
        <div
          className={`flex h-16 shrink-0 items-center gap-3 border-b border-white/10 px-5 ${
            collapsed ? 'lg:justify-center lg:px-0' : ''
          }`}
        >
          <Link to="/" onClick={onClose} className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-white">
              <ShieldCheck size={20} strokeWidth={2} aria-hidden="true" />
            </span>
            <span className={`min-w-0 ${collapsed ? 'lg:hidden' : ''}`}>
              <span className="block text-[15px] leading-5 font-semibold tracking-tight text-white">
                AegisBank
              </span>
              <span className="block truncate text-[11px] leading-4 text-slate-400">
                Fraud Detection Console
              </span>
            </span>
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="ml-auto rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="scrollbar-slim flex-1 overflow-y-auto px-3 py-4">
          {sections.map((section) => (
            <div key={section.label} className="mb-5 last:mb-0">
              <p
                className={`mb-1.5 px-3 text-[10px] font-semibold tracking-[0.12em] text-slate-500 uppercase ${
                  collapsed ? 'lg:hidden' : ''
                }`}
              >
                {section.label}
              </p>
              <ul className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={item.end}
                        onClick={onClose}
                        title={collapsed ? item.label : undefined}
                        className={({ isActive }) =>
                          `group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                            collapsed ? 'lg:justify-center lg:px-0' : ''
                          } ${
                            isActive
                              ? 'bg-white/10 text-white'
                              : 'text-slate-300 hover:bg-white/5 hover:text-white'
                          }`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            {isActive && (
                              <span
                                className="absolute top-1/2 left-0 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-accent"
                                aria-hidden="true"
                              />
                            )}
                            <span className="relative flex h-5 w-5 shrink-0 items-center justify-center">
                              <Icon size={18} strokeWidth={1.9} aria-hidden="true" />
                              {item.key === 'alerts' && pendingCount > 0 && (
                                <span
                                  className={`absolute -top-1 -right-1.5 h-2 w-2 rounded-full bg-warning ${
                                    collapsed ? 'lg:block hidden' : ''
                                  }`}
                                  aria-hidden="true"
                                />
                              )}
                            </span>
                            <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>
                              {item.label}
                            </span>
                            {item.key === 'alerts' && pendingCount > 0 && (
                              <span
                                className={`ml-auto rounded-full bg-warning/20 px-2 py-0.5 text-[11px] leading-4 font-semibold text-amber-300 tabular-nums ${
                                  collapsed ? 'lg:hidden' : ''
                                }`}
                              >
                                {pendingCount}
                              </span>
                            )}
                          </>
                        )}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Environment note */}
        <div className={`border-t border-white/10 p-4 ${collapsed ? 'lg:px-2' : ''}`}>
          <p className={`text-[11px] leading-4 text-slate-400 ${collapsed ? 'lg:hidden' : ''}`}>
            Simulated banking environment. No real funds are transferred and alerts do not block
            transactions.
          </p>
        </div>
      </aside>
    </>
  );
}
