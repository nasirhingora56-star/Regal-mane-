export function timeToMinutes(timeStr: string): number {
  const [hh = '0', mm = '0'] = timeStr.split(':');
  return Number(hh) * 60 + Number(mm);
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
  const hh = Math.floor(clamped / 60)
    .toString()
    .padStart(2, '0');
  const mm = (clamped % 60).toString().padStart(2, '0');
  return `${hh}:${mm}`;
}

export function hasTimeOverlap(
  startA: number,
  endA: number,
  startB: number,
  endB: number
): boolean {
  return startA < endB && endA > startB;
}

export function generateAvailableSlots(params: {
  dateStr: string;
  openTime: string;
  closeTime: string;
  intervalMinutes: number;
  durationMinutes: number;
  totalChairs: number;
  bookedRanges: Array<{ start_time: string; end_time: string; status: string }>;
  now?: Date;
}): Array<{ time: string; disabled: boolean; reason?: string }> {
  const {
    dateStr,
    openTime,
    closeTime,
    intervalMinutes,
    durationMinutes,
    totalChairs,
    bookedRanges,
    now = new Date(),
  } = params;

  const openMins = timeToMinutes(openTime);
  const closeMins = timeToMinutes(closeTime);
  const step = Math.max(5, intervalMinutes || 15);
  const dur = Math.max(5, durationMinutes || 30);
  const chairs = Math.max(1, totalChairs || 1);

  const todayStr = now.toISOString().split('T')[0];
  const isToday = dateStr === todayStr;
  const currentMins = now.getHours() * 60 + now.getMinutes();

  const activeBookings = bookedRanges.filter(
    (b) => !['cancelled', 'no_show'].includes(b.status)
  );

  const slots: Array<{ time: string; disabled: boolean; reason?: string }> = [];

  for (let start = openMins; start + dur <= closeMins; start += step) {
    const end = start + dur;
    const label = minutesToTime(start);

    if (isToday && start <= currentMins) {
      slots.push({ time: label, disabled: true, reason: 'past' });
      continue;
    }

    const overlappingCount = activeBookings.filter((b) =>
      hasTimeOverlap(start, end, timeToMinutes(b.start_time), timeToMinutes(b.end_time))
    ).length;

    if (overlappingCount >= chairs) {
      slots.push({ time: label, disabled: true, reason: 'booked' });
    } else {
      slots.push({ time: label, disabled: false });
    }
  }

  return slots;
}
