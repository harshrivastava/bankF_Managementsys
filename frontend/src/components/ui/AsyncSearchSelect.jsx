import { useEffect, useRef, useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import { inputClasses } from './Form';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { getErrorMessage } from '../../utils/errors';

/**
 * Searchable single-select backed by an async endpoint.
 *
 * Props:
 *  - value / onChange        currently selected entity (or null)
 *  - loadOptions(search)     returns Promise<Array<entity>>
 *  - getKey(entity)          unique key for list rendering
 *  - renderOption(entity)    row content inside the dropdown
 *  - renderSelected(entity)  content shown once an entity is selected
 */
export default function AsyncSearchSelect({
  value,
  onChange,
  loadOptions,
  getKey,
  renderOption,
  renderSelected,
  placeholder = 'Search…',
  emptyText = 'No matches found.',
  error = false,
  hint,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query, 250);
  const [options, setOptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const containerRef = useRef(null);
  const requestRef = useRef(0);

  // Close the dropdown when clicking outside.
  useEffect(() => {
    const handleOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Load options whenever the dropdown is open or the debounced query changes.
  useEffect(() => {
    if (!open) return undefined;

    requestRef.current += 1;
    const requestId = requestRef.current;
    setLoading(true);
    setLoadError('');

    loadOptions(debouncedQuery.trim())
      .then((result) => {
        if (requestId === requestRef.current) setOptions(result);
      })
      .catch((err) => {
        if (requestId === requestRef.current) {
          setOptions([]);
          setLoadError(getErrorMessage(err, 'Could not load options.'));
        }
      })
      .finally(() => {
        if (requestId === requestRef.current) setLoading(false);
      });

    return () => {
      requestRef.current += 1;
    };
  }, [open, debouncedQuery, loadOptions]);

  if (value) {
    return (
      <div>
        <div
          className={`flex items-center justify-between gap-3 rounded-lg border bg-slate-50/70 px-3 py-2 ${
            error ? 'border-red-300' : 'border-line'
          }`}
        >
          <div className="min-w-0 flex-1">{renderSelected(value)}</div>
          <button
            type="button"
            onClick={() => {
              onChange(null);
              setQuery('');
            }}
            className="shrink-0 rounded-md px-2 py-1 text-xs font-semibold text-accent-dark transition-colors hover:bg-blue-50"
          >
            Change
          </button>
        </div>
        {hint && !error && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <Search
          size={16}
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        <input
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          autoComplete="off"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setOpen(false);
          }}
          placeholder={placeholder}
          className={inputClasses(error, 'pl-9')}
        />
        {loading && (
          <Loader2
            size={15}
            className="absolute top-1/2 right-3 -translate-y-1/2 animate-spin text-accent"
            aria-hidden="true"
          />
        )}
      </div>

      {open && (
        <div className="absolute z-30 mt-1.5 w-full overflow-hidden rounded-xl border border-line bg-white shadow-pop">
          <div className="scrollbar-slim max-h-64 overflow-y-auto p-1.5" role="listbox">
            {loadError ? (
              <p className="px-3 py-3 text-sm text-danger">{loadError}</p>
            ) : loading && options.length === 0 ? (
              <p className="flex items-center gap-2 px-3 py-3 text-sm text-slate-500">
                <Loader2 size={14} className="animate-spin" aria-hidden="true" /> Searching…
              </p>
            ) : options.length === 0 ? (
              <p className="px-3 py-3 text-sm text-slate-500">{emptyText}</p>
            ) : (
              options.map((option) => (
                <button
                  key={getKey(option)}
                  type="button"
                  role="option"
                  aria-selected="false"
                  onClick={() => {
                    onChange(option);
                    setOpen(false);
                    setQuery('');
                  }}
                  className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-slate-50 focus:bg-slate-50 focus:outline-none"
                >
                  {renderOption(option)}
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {hint && !error && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}
