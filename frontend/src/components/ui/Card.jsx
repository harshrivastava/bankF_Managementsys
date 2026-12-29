export function Card({
  title,
  subtitle,
  action,
  children,
  className = '',
  headerClassName = '',
  bodyClassName = '',
}) {
  const hasHeader = Boolean(title || subtitle || action);
  return (
    <section className={`rounded-xl border border-line bg-surface shadow-card ${className}`}>
      {hasHeader && (
        <header
          className={`flex flex-wrap items-start justify-between gap-3 px-5 pt-5 pb-4 ${headerClassName}`}
        >
          <div className="min-w-0">
            {title && <h2 className="text-[15px] leading-6 font-semibold text-ink">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-[13px] text-slate-500">{subtitle}</p>}
          </div>
          {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
        </header>
      )}
      <div className={bodyClassName || (hasHeader ? 'px-5 pb-5' : 'p-5')}>{children}</div>
    </section>
  );
}

export function CardDivider() {
  return <div className="border-t border-line" />;
}
