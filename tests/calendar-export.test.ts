import { describe, expect, it } from 'vitest';
import { buildDoseCalendar, collectDoseSlots } from '../src/lib/calendarExport';
import type { Medication } from '../src/types';

const med = (name: string, schedules: Array<{ time: string; days: number[]; active?: boolean }>) =>
  ({
    id: name,
    name,
    medication_schedules: schedules.map((s, i) => ({
      id: `${name}-${i}`,
      medication_id: name,
      time_of_day: s.time,
      days_of_week: s.days,
      with_food: false,
      is_active: s.active ?? true,
    })),
  }) as unknown as Medication;

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
// Saturday 7 Nov 2026, 10:00 local time
const NOW = new Date(2026, 10, 7, 10, 0, 0);
const URL = 'https://vitascheduler.vercel.app';

describe('collectDoseSlots', () => {
  it('combines doses at the same time and days into one slot', () => {
    const slots = collectDoseSlots([
      med('Vitamin D', [{ time: '08:00:00', days: EVERY_DAY }]),
      med('Iron', [{ time: '08:00', days: EVERY_DAY }]),
      med('Magnesium', [{ time: '21:30', days: EVERY_DAY }]),
    ]);
    expect(slots).toEqual([
      { time: '08:00', days: EVERY_DAY, doses: 2 },
      { time: '21:30', days: EVERY_DAY, doses: 1 },
    ]);
  });

  it('skips paused schedules and schedules with no days', () => {
    expect(collectDoseSlots([med('Zinc', [{ time: '08:00', days: EVERY_DAY, active: false }, { time: '09:00', days: [] }])])).toEqual([]);
  });

  it('combines overlapping weekdays into one alert with the right dose count', () => {
    const medications = [
      med('Daily', [{ time: '08:00', days: EVERY_DAY }]),
      med('Weekdays', [{ time: '08:00', days: [1, 2, 3, 4, 5] }]),
    ];
    expect(collectDoseSlots(medications)).toEqual([
      { time: '08:00', days: [0, 6], doses: 1 },
      { time: '08:00', days: [1, 2, 3, 4, 5], doses: 2 },
    ]);

    const ics = buildDoseCalendar(medications, NOW, URL)!;
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=SU,SA');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR');
  });
});

describe('buildDoseCalendar', () => {
  it('returns nothing when there is nothing scheduled', () => {
    expect(buildDoseCalendar([], NOW, URL)).toBeNull();
  });

  it('creates a weekly repeating event with an alarm at the dose time', () => {
    const ics = buildDoseCalendar([med('Iron', [{ time: '08:00', days: [1, 3, 5] }])], NOW, URL)!;
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR');
    // NOW is a Saturday, so the first Monday/Wednesday/Friday is Monday 9 Nov
    expect(ics).toContain('DTSTART:20261109T080000');
    expect(ics).toContain('BEGIN:VALARM');
    expect(ics).toContain('TRIGGER:PT0M');
    expect(ics.trimEnd().endsWith('END:VCALENDAR')).toBe(true);
  });

  it('never puts medication names in the calendar', () => {
    const ics = buildDoseCalendar([med('Sertraline', [{ time: '08:00', days: EVERY_DAY }]), med('Iron', [{ time: '08:00', days: EVERY_DAY }])], NOW, URL)!;
    expect(ics).not.toMatch(/Sertraline|Iron/);
    expect(ics).toContain('SUMMARY:VitaScheduler: 2 doses due');
  });

  it('keeps every line within the calendar line-length limit', () => {
    const ics = buildDoseCalendar([med('Iron', [{ time: '08:00', days: EVERY_DAY }])], NOW, URL)!;
    for (const line of ics.split('\r\n')) expect(line.length).toBeLessThanOrEqual(75);
  });
});
