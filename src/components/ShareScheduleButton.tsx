import { useEffect, useState } from 'react';
import { Check, Share2 } from 'lucide-react';
import { shareSchedule } from '@/lib/shareSchedule';

interface ShareScheduleButtonProps {
  title: string;
  text: string;
}

const FEEDBACK_MS = 2500;

export default function ShareScheduleButton({ title, text }: ShareScheduleButtonProps) {
  const [feedback, setFeedback] = useState<'idle' | 'copied' | 'error'>('idle');

  useEffect(() => {
    if (feedback === 'idle') return;
    const id = window.setTimeout(() => setFeedback('idle'), FEEDBACK_MS);
    return () => window.clearTimeout(id);
  }, [feedback]);

  async function handleShare() {
    try {
      const outcome = await shareSchedule(title, text);
      if (outcome === 'copied') setFeedback('copied');
    } catch {
      setFeedback('error');
    }
  }

  return (
    <button type="button" onClick={handleShare} className="btn-secondary" aria-live="polite">
      {feedback === 'copied' ? (
        <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
      ) : (
        <Share2 className="h-4 w-4 text-brand-600" aria-hidden="true" />
      )}
      {feedback === 'copied' ? 'Copied to clipboard' : feedback === 'error' ? 'Could not share' : 'Share'}
    </button>
  );
}
