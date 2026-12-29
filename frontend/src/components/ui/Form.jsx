import { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export function inputClasses(hasError = false, extra = '') {
  return [
    'block h-10 w-full rounded-lg border bg-white px-3 text-sm text-ink shadow-[0_1px_2px_rgba(16,24,40,0.04)]',
    'placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2',
    'disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500',
    hasError
      ? 'border-red-300 focus:border-danger focus:ring-red-500/15'
      : 'border-line hover:border-slate-300 focus:border-accent focus:ring-accent/20',
    extra,
  ].join(' ');
}

export function Field({ label, htmlFor, error, hint, required = false, children, className = '' }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-medium text-slate-700">
          {label}
          {required && <span className="ml-0.5 text-danger">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="mt-1.5 text-xs font-medium text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}

export function Input({ error = false, className = '', ...props }) {
  return <input {...props} className={inputClasses(error, className)} />;
}

export function Select({ error = false, className = '', children, ...props }) {
  return (
    <select {...props} className={inputClasses(error, `pr-8 ${className}`)}>
      {children}
    </select>
  );
}

export function Textarea({ error = false, className = '', rows = 3, ...props }) {
  return (
    <textarea
      rows={rows}
      {...props}
      className={inputClasses(error, `h-auto min-h-[84px] resize-y py-2 leading-relaxed ${className}`)}
    />
  );
}

/** Password input with a show/hide toggle. */
export function PasswordInput({ error = false, className = '', ...props }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        {...props}
        type={visible ? 'text' : 'password'}
        className={inputClasses(error, `pr-10 ${className}`)}
      />
      <button
        type="button"
        onClick={() => setVisible((current) => !current)}
        className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-ink"
        aria-label={visible ? 'Hide password' : 'Show password'}
        tabIndex={-1}
      >
        {visible ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}

/** Simple accessible label + select used in list filter bars. */
export function FilterSelect({ id, label, value, onChange, children, className = '' }) {
  const generatedId = useId();
  const selectId = id || generatedId;
  return (
    <div className={className}>
      <label htmlFor={selectId} className="sr-only">
        {label}
      </label>
      <Select id={selectId} value={value} onChange={(event) => onChange(event.target.value)}>
        {children}
      </Select>
    </div>
  );
}
