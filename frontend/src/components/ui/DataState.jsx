import { AlertTriangle, Loader2, RefreshCw } from 'lucide-react';
import Button from './Button';

export function EmptyState({ icon: Icon, title, description, action, className = '' }) {
  return (
    <div className={`flex flex-col items-center justify-center px-6 py-14 text-center ${className}`}>
      {Icon && (
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
          <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
        </span>
      )}
      <h3 className="mt-4 text-sm font-semibold text-ink">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ title = 'Unable to load data', message, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center" role="alert">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-danger">
        <AlertTriangle size={22} strokeWidth={1.8} aria-hidden="true" />
      </span>
      <h3 className="mt-4 text-sm font-semibold text-ink">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-slate-500">{message || 'Please try again.'}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" icon={RefreshCw} onClick={onRetry} className="mt-5">
          Try again
        </Button>
      )}
    </div>
  );
}

export function LoadingBlock({ label = 'Loading…', className = '' }) {
  return (
    <div className={`flex items-center justify-center gap-2.5 px-6 py-14 text-sm text-slate-500 ${className}`}>
      <Loader2 size={18} className="animate-spin text-accent" aria-hidden="true" />
      {label}
    </div>
  );
}

export function FullPageLoader({ label = 'Loading…' }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-canvas">
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-white">
        <Loader2 size={20} className="animate-spin" aria-hidden="true" />
      </span>
      <p className="text-sm text-slate-500">{label}</p>
    </div>
  );
}
