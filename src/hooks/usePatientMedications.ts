import { useEffect, useState } from 'react';
import { fetchPatientMedications } from '@/lib/api';
import type { Medication } from '@/types';

export function usePatientMedications(patientId: string | null) {
  const [medications, setMedications] = useState<Medication[]>([]);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!patientId) return;
    let cancelled = false;
    setLoadState('loading');
    fetchPatientMedications(patientId)
      .then((rows) => {
        if (cancelled) return;
        setMedications(rows);
        setErrorMessage(null);
        setLoadState('ready');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setErrorMessage(err instanceof Error ? err.message : 'Something went wrong.');
        setLoadState('error');
      });
    return () => {
      cancelled = true;
    };
  }, [patientId]);

  return { medications, loadState, errorMessage };
}
