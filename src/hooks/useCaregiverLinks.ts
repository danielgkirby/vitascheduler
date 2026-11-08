import { useCallback, useEffect, useState } from 'react';
import { listCaregiverLinks, type CaregiverLink } from '@/lib/caregiver';

export function useCaregiverLinks() {
  const [links, setLinks] = useState<CaregiverLink[]>([]);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setLinks(await listCaregiverLinks());
      setErrorMessage(null);
      setLoadState('ready');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Something went wrong.');
      setLoadState('error');
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { links, loadState, errorMessage, refresh };
}
