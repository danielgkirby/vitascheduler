import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, FileText, Share2 } from 'lucide-react';
import { shareSchedule } from '@/lib/shareSchedule';

interface ShareScheduleButtonProps {
  title: string;
  text: string;
}

const FEEDBACK_MS = 2500;

export default function ShareScheduleButton({ title, text }: ShareScheduleButtonProps) {
  const [feedback, setFeedback] = useState<'idle' | 'copied' | 'error'>('idle');
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (feedback === 'idle') return;
    const id = window.setTimeout(() => setFeedback('idle'), FEEDBACK_MS);
    return () => window.clearTimeout(id);
  }, [feedback]);

  useEffect(() => {
    if (!open) return;
    const handlePointer = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointer);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  async function handleShare() {
    setOpen(false);
    try {
      const outcome = await shareSchedule(title, text);
      if (outcome === 'copied') setFeedback('copied');
    } catch {
      setFeedback('error');
    }
  }

  function handleSavePdf() {
    setOpen(false);
    window.print();
  }

  const label = feedback === 'copied' ? 'Copied to clipboard' : feedback === 'error' ? 'Could not share' : 'Share';

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-live="polite"
        className="btn-secondary"
      >
        {feedback === 'copied' ? (
          <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
        ) : (
          <Share2 className="h-4 w-4 text-brand-600" aria-hidden="true" />
        )}
        {label}
        <ChevronDown
          className={`h-4 w-4 text-slate-500 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="menu"
          className="animate-fade-up absolute right-0 z-20 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
        >
          <button
            type="button"
            role="menuitem"
            onClick={handleShare}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            <Share2 className="h-4 w-4 text-brand-600" aria-hidden="true" />
            Share schedule
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={handleSavePdf}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            <FileText className="h-4 w-4 text-brand-600" aria-hidden="true" />
            Save as PDF
          </button>
        </div>
      )}
    </div>
  );
}
