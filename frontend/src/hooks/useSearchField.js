import { useEffect, useRef, useState } from 'react';
import { useDebouncedValue } from './useDebouncedValue';

/**
 * Local input state for a debounced search field whose source of truth is the
 * URL query string. Typing updates the URL after `delay` ms; external URL
 * changes (Clear filters, back button, links) are mirrored back into the input.
 */
export function useSearchField(urlValue, onCommit, delay = 350) {
  const [value, setValue] = useState(urlValue);
  const [syncedUrlValue, setSyncedUrlValue] = useState(urlValue);
  const debounced = useDebouncedValue(value, delay);
  const commitRef = useRef(onCommit);
  commitRef.current = onCommit;

  if (urlValue !== syncedUrlValue) {
    setSyncedUrlValue(urlValue);
    if (urlValue !== value) setValue(urlValue);
  }

  useEffect(() => {
    if (debounced !== urlValue) {
      commitRef.current(debounced);
    }
    // Only typing (debounced value) should trigger commits; URL changes flow the other way.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  return [value, setValue];
}
