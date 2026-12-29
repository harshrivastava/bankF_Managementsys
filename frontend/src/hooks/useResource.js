import { useCallback, useEffect, useState } from 'react';
import api from '../services/api';
import { getErrorMessage } from '../utils/errors';

/**
 * Fetch a single resource (GET path). Reloads when `path` changes.
 * `setData` lets pages merge mutation responses into the loaded payload.
 */
export function useResource(path) {
  const [state, setState] = useState({ loading: true, error: '', status: null, data: null });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!path) return undefined;
    let cancelled = false;
    setState((previous) => ({ ...previous, loading: true, error: '' }));

    api
      .get(path)
      .then(({ data }) => {
        if (!cancelled) setState({ loading: false, error: '', status: 200, data });
      })
      .catch((error) => {
        if (!cancelled) {
          setState({
            loading: false,
            error: getErrorMessage(error),
            status: error.response?.status ?? 0,
            data: null,
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [path, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  const setData = useCallback((updater) => {
    setState((previous) => ({
      ...previous,
      data: typeof updater === 'function' ? updater(previous.data) : updater,
    }));
  }, []);

  return { ...state, reload, setData };
}
