import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';

const TONES = {
  info: {
    wrapper: 'border-blue-100 bg-blue-50/70 text-slate-700',
    icon: 'text-accent-dark',
    Icon: Info,
  },
  warning: {
    wrapper: 'border-amber-200/80 bg-amber-50 text-amber-900',
    icon: 'text-warning-dark',
    Icon: AlertTriangle,
  },
  danger: {
    wrapper: 'border-red-200/80 bg-red-50 text-red-900',
    icon: 'text-danger',
    Icon: AlertCircle,
  },
  success: {
    wrapper: 'border-emerald-200/80 bg-emerald-50 text-emerald-900',
    icon: 'text-success',
    Icon: CheckCircle2,
  },
  neutral: {
    wrapper: 'border-line bg-slate-50 text-slate-600',
    icon: 'text-slate-500',
    Icon: Info,
  },
};

/** Inline callout used for disclaimers, form errors and contextual notices. */
export default function Alert({ tone = 'info', title, children, icon, className = '', action }) {
  const config = TONES[tone] || TONES.info;
  const Icon = icon || config.Icon;

  return (
    <div className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${config.wrapper} ${className}`} role={tone === 'danger' ? 'alert' : undefined}>
      <Icon size={17} className={`mt-0.5 shrink-0 ${config.icon}`} aria-hidden="true" />
      <div className="min-w-0 flex-1 leading-relaxed">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={title ? 'mt-0.5 opacity-90' : ''}>{children}</div>}
      </div>
      {action && <div className="shrink-0 self-center">{action}</div>}
    </div>
  );
}
