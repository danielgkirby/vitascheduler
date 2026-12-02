import { useState } from 'react';
import WeeklySchedule, { type WeeklyViewProps } from '@/components/WeeklySchedule';
import { useWeekLogs } from '@/hooks/useWeekLogs';
import { localDateString } from '@/lib/dates';
import { addDays, startOfWeek } from '@/lib/week';

export default function WeeklyView(props: WeeklyViewProps) {
  const [weekStart, setWeekStart] = useState(() => startOfWeek(props.now));
  const result = useWeekLogs(localDateString(weekStart), localDateString(addDays(weekStart, 6)));
  return <WeeklySchedule {...props} {...result} weekStart={weekStart} onChangeWeek={setWeekStart} />;
}
