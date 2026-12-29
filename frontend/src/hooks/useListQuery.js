import { useCallback, useEffect, useState } from 'react';
import api from '../services/api';
import { getErrorMessage } from '../utils/errors';

/**
 * Small data-fetching helper for GET endpoints.
 * Re-fetches whenever the URL or serialised params change; ignores stale
 * responses from earlier requests.
 */
export function useListQuery(path, params = {}) {
  const paramsKey = JSON.stringify(params);
  const [state, setState] = useState({ loading: true, error: '', data: null });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState((previous) => ({ ...previous, loading: true, error: '' }));

    api
      .get(path, { params: JSON.parse(paramsKey) })
      .then(({ data }) => {
        if (!cancelled) setState({ loading: false, error: '', data });
      })
      .catch((error) => {
        if (!cancelled) {
          setState({ loading: false, error: getErrorMessage(error), data: null });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [path, paramsKey, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  return { ...state, reload };
}
