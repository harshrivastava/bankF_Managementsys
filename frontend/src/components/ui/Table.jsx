export function Table({ children, className = '' }) {
  return (
    <div className="scrollbar-slim overflow-x-auto">
      <table className={`w-full border-collapse text-left text-sm ${className}`}>{children}</table>
    </div>
  );
}

export function THead({ children }) {
  return <thead className="border-y border-line bg-slate-50/70">{children}</thead>;
}

export function TH({ children, className = '' }) {
  return (
    <th scope="col" className={`table-head ${className}`}>
      {children}
    </th>
  );
}

export function TBody({ children }) {
  return <tbody className="divide-y divide-line">{children}</tbody>;
}

export function TD({ children, className = '' }) {
  return <td className={`table-cell ${className}`}>{children}</td>;
}

export function TableSkeleton({ rows = 6, cols = 5 }) {
  return (
    <div className="animate-pulse divide-y divide-line" aria-hidden="true">
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div key={rowIndex} className="flex items-center gap-5 px-5 py-4">
          {Array.from({ length: cols }).map((__, colIndex) => (
            <div
              key={colIndex}
              className={`h-3.5 rounded bg-slate-200/80 ${
                colIndex === 0 ? 'w-36' : colIndex === cols - 1 ? 'ml-auto w-16' : 'w-24'
              }`}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
