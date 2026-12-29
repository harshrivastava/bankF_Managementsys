import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Keep list filters and pagination in the URL query string so views are
 * shareable/bookmarkable and dashboard links can pre-filter a list.
 *
 * `defaults` must be a stable (module-level) object. Changing any filter other
 * than `page` resets pagination to page 1.
 */
export function useQueryFilters(defaults) {
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = useMemo(() => {
    const next = {};
    for (const key of Object.keys(defaults)) {
      const value = searchParams.get(key);
      next[key] = value === null ? defaults[key] : value;
    }
    return next;
  }, [searchParams, defaults]);

  const setFilter = useCallback(
    (key, value) => {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          const asString = value === null || value === undefined ? '' : String(value);
          if (asString === '' || asString === String(defaults[key])) {
            next.delete(key);
          } else {
            next.set(key, asString);
          }
          if (key !== 'page') {
            next.delete('page');
          }
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams, defaults]
  );

  const clearFilters = useCallback(() => {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        for (const key of Object.keys(defaults)) {
          if (key !== 'page') next.delete(key);
        }
        next.delete('page');
        return next;
      },
      { replace: true }
    );
  }, [setSearchParams, defaults]);

  const hasActiveFilters = Object.keys(defaults).some(
    (key) => key !== 'page' && filters[key] !== defaults[key]
  );

  return { filters, setFilter, clearFilters, hasActiveFilters };
}
