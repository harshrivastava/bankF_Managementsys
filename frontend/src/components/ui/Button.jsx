import { Loader2 } from 'lucide-react';

const BASE =
  'inline-flex select-none items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/45 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-55';

const VARIANTS = {
  primary: 'bg-primary text-white shadow-sm hover:bg-primary-light active:bg-primary-dark',
  secondary: 'border border-line bg-white text-ink shadow-sm hover:bg-slate-50 active:bg-slate-100',
  danger: 'bg-danger text-white shadow-sm hover:bg-danger-dark active:bg-red-800',
  'danger-outline': 'border border-red-200 bg-white text-danger hover:bg-red-50 active:bg-red-100',
  ghost: 'text-slate-600 hover:bg-slate-100 hover:text-ink',
};

const SIZES = {
  sm: 'h-9 px-3 text-[13px]',
  md: 'h-10 px-4 text-sm',
  lg: 'h-11 px-5 text-sm',
};

export function buttonClasses(variant = 'primary', size = 'md', extra = '') {
  return `${BASE} ${VARIANTS[variant] || VARIANTS.primary} ${SIZES[size] || SIZES.md} ${extra}`;
}

export default function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  icon: Icon,
  children,
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={buttonClasses(variant, size, className)}
      {...props}
    >
      {loading ? (
        <Loader2 size={16} className="animate-spin" aria-hidden="true" />
      ) : Icon ? (
        <Icon size={16} aria-hidden="true" />
      ) : null}
      {children}
    </button>
  );
}
