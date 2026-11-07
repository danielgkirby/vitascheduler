import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.fn(async () => ({ error: null }));
vi.mock('../src/lib/supabase', () => ({ supabase: { rpc } }));

const { setPilotAnalyticsAccount, trackReminderEvent } = await import('../src/lib/pilot');

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('trackReminderEvent', () => {
  beforeEach(() => {
    rpc.mockClear();
    setPilotAnalyticsAccount(null);
  });

  it('does nothing when nobody is signed in', async () => {
    trackReminderEvent('reminder_opened');
    await flush();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('sends only the event name for the signed-in account', async () => {
    setPilotAnalyticsAccount('user-1');
    trackReminderEvent('reminders_enabled');
    await flush();
    expect(rpc).toHaveBeenCalledWith('pilot_account_event', {
      p_user_id: 'user-1',
      p_event: 'reminders_enabled',
      p_step: null,
      p_operation: null,
    });
  });
});
