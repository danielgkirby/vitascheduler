import { ChevronRight, type LucideIcon } from 'lucide-react';

interface AccountRowProps {
  icon: LucideIcon;
  title: string;
  value: string;
  actionLabel: string;
  onAction: () => void;
}

export default function AccountRow({ icon: Icon, title, value, actionLabel, onAction }: AccountRowProps) {
  return (
    <div className="flex items-center gap-4 px-5 py-4 sm:px-6">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-slate-500">{title}</p>
        <p className="mt-0.5 truncate text-base font-semibold text-slate-900">{value}</p>
      </div>
      <button
        type="button"
        onClick={onAction}
        className="inline-flex shrink-0 items-center gap-1 rounded-lg px-3 py-2 text-sm font-semibold text-brand-700 transition-colors duration-200 hover:bg-brand-50 hover:text-brand-800"
      >
        {actionLabel}
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
