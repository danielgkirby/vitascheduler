import { beforeEach, describe, expect, it, vi } from 'vitest';
const from = vi.hoisted(() => vi.fn());
vi.mock('../src/lib/supabase', () => ({ supabase: { from } }));
import { saveMedication, recordDose } from '../src/lib/api';
import { FREE_MEDICATION_LIMIT } from '../src/lib/entitlements';
beforeEach(() => from.mockReset());
describe('existing medication and dose API contracts', () => {
  it('preserves the three-item limit message', async () => {
    from.mockReturnValue({ insert: () => ({ select: () => ({ single: async () => ({ data: null, error: { message: 'FREE_LIMIT_REACHED' } }) }) }) });
    await expect(saveMedication({ name: 'Synthetic', category: 'other', dosage: null, form: null, color: null, imprint: null, notes: null, pill_count: null, refill_threshold: 7 }, [], null)).rejects.toThrow('up to 3');
    expect(FREE_MEDICATION_LIMIT).toBe(3);
  });
  it('upserts a dose with a timestamp and the schedule/date uniqueness key', async () => {
    const upsert = vi.fn().mockResolvedValue({ error: null }); from.mockReturnValue({ upsert });
    await recordDose('synthetic-schedule', '2026-11-06', 'taken');
    expect(upsert).toHaveBeenCalledWith(expect.objectContaining({ schedule_id: 'synthetic-schedule', log_date: '2026-11-06', status: 'taken', logged_at: expect.any(String) }), { onConflict: 'schedule_id,log_date' });
  });
});
