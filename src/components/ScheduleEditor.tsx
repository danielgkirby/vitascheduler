import { useId } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { WEEKDAY_LABELS } from '@/lib/dates';
import { ALL_DAYS, createEmptySchedule } from '@/lib/doses';
import type { ScheduleInput } from '@/types';

interface ScheduleEditorProps {
  schedules: ScheduleInput[];
  single?: boolean;
  errors?: Record<string, string>;
  idPrefix?: string;
  onChange: (schedules: ScheduleInput[]) => void;
}

export default function ScheduleEditor({ schedules, onChange, single = false, errors = {}, idPrefix }: ScheduleEditorProps) {
  const generatedId = useId();
  const prefix = idPrefix ?? generatedId;
  function update(index: number, patch: Partial<ScheduleInput>) {
    onChange(schedules.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  }

  function toggleDay(index: number, day: number) {
    const current = schedules[index].days_of_week;
    const next = current.includes(day)
      ? current.filter((d) => d !== day)
      : [...current, day].sort((a, b) => a - b);
    update(index, { days_of_week: next });
  }

  function remove(index: number) {
    onChange(schedules.filter((_, i) => i !== index));
  }

  return (
    <div className="space-y-3">
      {schedules.length === 0 && (
        <p className="rounded-lg border border-dashed border-slate-300 px-4 py-5 text-center text-sm text-slate-500">
          No times yet. Add one so reminders appear on the Today page.
        </p>
      )}

      {schedules.map((schedule, index) => (
        <div
          key={schedule.id ?? `new-${index}`}
          className={`animate-fade-up rounded-xl border bg-slate-50/60 p-4 ${errors[`${prefix}-time-${index}`] || errors[`${prefix}-days-${index}`] ? 'border-rose-500' : 'border-slate-200'}`}
        >
          <div className="flex flex-wrap items-center gap-3">
            <input
              id={`${prefix}-time-${index}`}
              aria-invalid={Boolean(errors[`${prefix}-time-${index}`])}
              aria-describedby={errors[`${prefix}-time-${index}`] ? `${prefix}-time-${index}-error` : undefined}
              type="time"
              aria-label={`Time for dose ${index + 1}`}
              value={schedule.time_of_day.slice(0, 5)}
              onChange={(e) => update(index, { time_of_day: e.target.value })}
              className={`input-base w-auto !py-2 ${errors[`${prefix}-time-${index}`] ? '!border-rose-500 !ring-rose-200' : ''}`}
              required
            />
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={schedule.with_food}
                onChange={(e) => update(index, { with_food: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              With food
            </label>
            {!single && (
              <button
                type="button"
                onClick={() => remove(index)}
                aria-label={`Remove dose time ${index + 1}`}
                className="ml-auto rounded-lg p-2 text-slate-500 transition-colors duration-200 hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {errors[`${prefix}-time-${index}`] && <p id={`${prefix}-time-${index}-error`} className="mt-2 text-xs text-rose-700">{errors[`${prefix}-time-${index}`]}</p>}
          <div id={`${prefix}-days-${index}`} tabIndex={-1} aria-invalid={Boolean(errors[`${prefix}-days-${index}`])} aria-describedby={errors[`${prefix}-days-${index}`] ? `${prefix}-days-${index}-error` : undefined} className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Days of the week">
            {ALL_DAYS.map((day) => {
              const selected = schedule.days_of_week.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleDay(index, day)}
                  aria-pressed={selected}
                  className={`h-9 min-w-[2.75rem] rounded-lg px-2 text-xs font-medium transition-all duration-200 ${
                    selected
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'border border-slate-300 bg-white text-slate-600 hover:border-slate-400'
                  }`}
                >
                  {WEEKDAY_LABELS[day]}
                </button>
              );
            })}
          </div>
          {errors[`${prefix}-days-${index}`] && <p id={`${prefix}-days-${index}-error`} className="mt-2 text-xs text-rose-700">{errors[`${prefix}-days-${index}`]}</p>}
        </div>
      ))}

      {!single && (
        <button
          type="button"
          onClick={() => onChange([...schedules, createEmptySchedule()])}
          className="btn-secondary w-full !border-dashed"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add a time
        </button>
      )}
    </div>
  );
}
