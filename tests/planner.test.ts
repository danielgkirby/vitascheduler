import { describe, expect, it } from 'vitest';
import { checkConfirmedSchedule } from '../src/lib/planner';
import { intake } from './fixtures';
const schedule = (time: string, days = [0,1,2,3,4,5,6]) => ({ id:null, time_of_day:time, days_of_week:days, with_food:false });
describe('saving confirmed directions', () => {
  it('rejects manually edited clocks that contradict a confirmed prescription', () => {
    expect(checkConfirmedSchedule(intake({fixedTimes:['08:00']}), [schedule('19:00')]).error).toContain('fixed prescription times');
  });
  it('rejects missing doses on a selected weekday', () => {
    expect(checkConfirmedSchedule(intake(), [schedule('08:00',[1])]).error).toContain('frequency and days');
  });
  it('accepts exact confirmed times even when schedule rows split weekdays', () => {
    expect(checkConfirmedSchedule(intake({fixedTimes:['08:00']}), [schedule('08:00',[0,1,2]),schedule('08:00',[3,4,5,6])])).toEqual({times:['08:00']});
  });
});
