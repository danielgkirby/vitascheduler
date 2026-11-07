import { useEffect, useState } from 'react';
import { fetchDoseLogsInRange } from '@/lib/api';
import type { DoseLog } from '@/types';

type WeekLogState = 'loading' | 'ready' | 'error';

export function useWeekLogs(fromDate: string, toDate: string) {
  const [logs, setLogs] = useState<DoseLog[]>([]);
  const [state, setState] = useState<WeekLogState>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setState('loading');
      try {
        const rows = await fetchDoseLogsInRange(fromDate, toDate);
        if (cancelled) return;
        setLogs(rows);
        setErrorMessage(null);
        setState('ready');
      } catch (err) {
        if (cancelled) return;
        setErrorMessage(err instanceof Error ? err.message : 'Something went wrong.');
        setState('error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fromDate, toDate, attempt]);

  return { logs, state, errorMessage, retry: () => setAttempt((n) => n + 1) };
}
