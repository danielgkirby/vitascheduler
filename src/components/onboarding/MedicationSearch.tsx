import { useState } from 'react';
import MedicationFormModal from '@/components/MedicationFormModal';
import { useIntelligence } from '@/hooks/useIntelligence';
import { saveMedication } from '@/lib/api';
import type { InteractionPair, Medication, ReferenceItem, TimingGuidance } from '@/types';

interface MedicationSearchProps {
  references: ReferenceItem[]; medications: Medication[]; timing: TimingGuidance[];
  pairs: InteractionPair[]; onAdded: () => Promise<void>;
}
export default function MedicationSearch({ medications, onAdded }: MedicationSearchProps) {
  const [open, setOpen] = useState(false);
  const intelligence = useIntelligence(medications);
  return <div className="space-y-3">
    <p className="text-sm text-slate-600">Find an official match, confirm your prescribed dose and frequency, then review the schedule.</p>
    <button type="button" className="btn-primary" onClick={() => setOpen(true)}>Search medications and supplements</button>
    {open && <MedicationFormModal medication={null} prefill={null} medications={medications} intelligence={intelligence}
      onClose={() => setOpen(false)} onDelete={async () => {}}
      onSave={async (input, schedules, existing) => { await saveMedication(input, schedules, existing); await onAdded(); }} />}
  </div>;
}
