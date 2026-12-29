import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CreditCard,
  ShieldAlert,
  ShieldCheck,
  UserRound,
} from 'lucide-react';

const TONES = {
  slate: 'border-slate-200 bg-slate-100 text-slate-700',
  blue: 'border-blue-200 bg-blue-50 text-blue-700',
  green: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  amber: 'border-amber-200 bg-amber-50 text-amber-800',
  red: 'border-red-200 bg-red-50 text-red-700',
  navy: 'border-primary/15 bg-primary/5 text-primary',
  violet: 'border-violet-200 bg-violet-50 text-violet-700',
};

export function Badge({ tone = 'slate', dot = false, dotClass = 'bg-current', className = '', children }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${TONES[tone] || TONES.slate} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} aria-hidden="true" />}
      {children}
    </span>
  );
}

const RISK = {
  HIGH: { tone: 'red', dotClass: 'bg-danger', label: 'HIGH RISK', Icon: ShieldAlert },
  NORMAL: { tone: 'green', dotClass: 'bg-success', label: 'NORMAL', Icon: ShieldCheck },
};

export function RiskBadge({ level }) {
  const config = RISK[level] || {
    tone: 'slate',
    dotClass: 'bg-slate-400',
    label: level || 'UNKNOWN',
    Icon: ShieldCheck,
  };
  const { Icon } = config;
  return (
    <Badge tone={config.tone} className="gap-1.5 py-0.5 font-semibold tracking-wide uppercase">
      <Icon size={12} strokeWidth={2.2} aria-hidden="true" />
      {config.label}
    </Badge>
  );
}

const ALERT_STATUS = {
  Pending: { tone: 'amber', dotClass: 'bg-warning' },
  'Under Review': { tone: 'blue', dotClass: 'bg-accent' },
  Resolved: { tone: 'green', dotClass: 'bg-success' },
  'False Positive': { tone: 'slate', dotClass: 'bg-slate-400' },
};

export function AlertStatusBadge({ status }) {
  const config = ALERT_STATUS[status] || { tone: 'slate', dotClass: 'bg-slate-400' };
  return (
    <Badge tone={config.tone} dot dotClass={config.dotClass}>
      {status || 'Unknown'}
    </Badge>
  );
}

const TX_STATUS = {
  Completed: { tone: 'green', dotClass: 'bg-success' },
  Pending: { tone: 'amber', dotClass: 'bg-warning' },
  Failed: { tone: 'red', dotClass: 'bg-danger' },
};

export function TransactionStatusBadge({ status }) {
  const config = TX_STATUS[status] || { tone: 'slate', dotClass: 'bg-slate-400' };
  return (
    <Badge tone={config.tone} dot dotClass={config.dotClass}>
      {status || 'Unknown'}
    </Badge>
  );
}

const TX_TYPES = {
  Deposit: { Icon: ArrowDownLeft, className: 'text-emerald-600' },
  Withdrawal: { Icon: ArrowUpRight, className: 'text-rose-600' },
  Transfer: { Icon: ArrowLeftRight, className: 'text-blue-600' },
  Payment: { Icon: CreditCard, className: 'text-violet-600' },
};

export function TransactionTypeBadge({ type }) {
  const config = TX_TYPES[type] || { Icon: ArrowLeftRight, className: 'text-slate-500' };
  const { Icon } = config;
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-slate-700">
      <Icon size={15} className={config.className} aria-hidden="true" />
      {type}
    </span>
  );
}

export function RoleBadge({ role }) {
  if (role === 'ADMIN') {
    return (
      <Badge tone="navy">
        <ShieldCheck size={12} aria-hidden="true" />
        Admin
      </Badge>
    );
  }
  return (
    <Badge tone="slate">
      <UserRound size={12} aria-hidden="true" />
      Staff
    </Badge>
  );
}

export function ActiveBadge({ active }) {
  return active ? (
    <Badge tone="green" dot dotClass="bg-success">
      Active
    </Badge>
  ) : (
    <Badge tone="slate" dot dotClass="bg-slate-400">
      Inactive
    </Badge>
  );
}

const ACCOUNT_TYPE = {
  Savings: 'blue',
  Current: 'violet',
};

export function AccountTypeBadge({ type }) {
  return <Badge tone={ACCOUNT_TYPE[type] || 'slate'}>{type}</Badge>;
}
