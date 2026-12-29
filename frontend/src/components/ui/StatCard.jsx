import { Link } from 'react-router-dom';

const TONES = {
  default: 'bg-slate-100 text-slate-600',
  accent: 'bg-blue-50 text-accent-dark',
  navy: 'bg-primary/5 text-primary',
  warning: 'bg-amber-50 text-warning-dark',
  danger: 'bg-red-50 text-danger',
  success: 'bg-emerald-50 text-success',
};

export default function StatCard({ label, value, icon: Icon, hint, tone = 'default', to }) {
  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] leading-5 font-medium text-slate-500">{label}</p>
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${TONES[tone] || TONES.default}`}
        >
          <Icon size={17} strokeWidth={1.9} aria-hidden="true" />
        </span>
      </div>
      <p className="mt-2 text-[26px] leading-8 font-semibold tracking-tight text-ink tabular-nums">
        {value}
      </p>
      {hint && <p className="mt-1.5 text-xs leading-4 text-slate-500">{hint}</p>}
    </>
  );

  const base = 'block rounded-xl border border-line bg-surface p-4 shadow-card sm:p-5';

  if (to) {
    return (
      <Link to={to} className={`${base} transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40`}>
        {content}
      </Link>
    );
  }

  return <div className={base}>{content}</div>;
}
