import { useCallback, useEffect, useState } from 'react';
import {
  fetchDoseLogsInRange,
  fetchInteractionPairs,
  fetchMedications,
  fetchReferenceItems,
  fetchTimingGuidance,
} from '@/lib/api';
import type { DoseLog, InteractionPair, Medication, ReferenceItem, TimingGuidance } from '@/types';

export type LoadState = 'loading' | 'ready' | 'error';

export function useVitaData(dayKey: string) {
  const [medications, setMedications] = useState<Medication[]>([]);
  const [logs, setLogs] = useState<DoseLog[]>([]);
  const [references, setReferences] = useState<ReferenceItem[]>([]);
  const [timing, setTiming] = useState<TimingGuidance[]>([]);
  const [interactionPairs, setInteractionPairs] = useState<InteractionPair[]>([]);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [meds, dayLogs, refs, timingRows, pairs] = await Promise.all([
        fetchMedications(),
        fetchDoseLogsInRange(dayKey, dayKey),
        fetchReferenceItems().catch(() => []),
        fetchTimingGuidance().catch(() => []),
        fetchInteractionPairs().catch(() => []),
      ]);
      setMedications(meds);
      setLogs(dayLogs);
      setReferences(refs);
      setTiming(timingRows);
      setInteractionPairs(pairs);
      setErrorMessage(null);
      setLoadState('ready');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Something went wrong.');
      setLoadState('error');
    }
  }, [dayKey]);


  useEffect(() => {
    (async () => {
      await refresh();
    })();
  }, [refresh]);

  return { medications, logs, references, timing, interactionPairs, loadState, errorMessage, refresh };
}
