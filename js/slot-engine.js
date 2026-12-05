// "HH:MM" ko midnight se total minutes mein badalta hai
export function timeToMinutes(timeStr) {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return hours * 60 + minutes;
}

// Total minutes ko wapas "HH:MM" mein badalta hai
export function minutesToTime(totalMins) {
  const hrs = Math.floor(totalMins / 60).toString().padStart(2, '0');
  const mins = (totalMins % 60).toString().padStart(2, '0');
  return `${hrs}:${mins}`;
}

// Chuni hui date aur service duration ke hisaab se available slots nikalta hai
export function getAvailableSlots({ dateStr, serviceDuration, settings, existingAppointments }) {
  if (settings.is_emergency_closed) return [];

  const dayOfWeek = new Date(dateStr + 'T00:00:00').getDay();
  if (settings.weekly_off_day !== null && dayOfWeek === settings.weekly_off_day) {
    return [];
  }

  const openMins = timeToMinutes(settings.open_time);
  const closeMins = timeToMinutes(settings.close_time);
  const activeBookings = existingAppointments.filter(
    (app) => app.status !== 'cancelled' && app.status !== 'completed'
  );

  // Shop open time + active bookings ke exact end times + 15-min intervals
  const candidateStarts = new Set([openMins]);
  for (let m = openMins; m + serviceDuration <= closeMins; m += 15) {
    candidateStarts.add(m);
  }
  activeBookings.forEach((app) => {
    const endM = timeToMinutes(app.end_time);
    if (endM >= openMins && endM + serviceDuration <= closeMins) {
      candidateStarts.add(endM);
    }
  });

  const sortedCandidates = Array.from(candidateStarts).sort((a, b) => a - b);

  return sortedCandidates
    .filter((startM) => {
      const endM = startM + serviceDuration;
      if (endM > closeMins) return false;

      // [startM, endM) ke beech kitni chairs busy hain
      const overlappingChairs = activeBookings.filter((app) => {
        const appStart = timeToMinutes(app.start_time);
        const appEnd = timeToMinutes(app.end_time);
        return startM < appEnd && endM > appStart;
      }).length;

      return overlappingChairs < settings.total_chairs;
    })
    .map((startM) => ({
      startTime: minutesToTime(startM),
      endTime: minutesToTime(startM + serviceDuration),
    }));
}

// Queue mein har customer ka waiting time calculate karta hai
export function calculateWaitingTimes(appointments, nowTimeStr) {
  const nowMins = timeToMinutes(nowTimeStr);
  const active = appointments
    .filter((a) => a.status === 'in_chair' || a.status === 'waiting')
    .sort((a, b) => timeToMinutes(a.start_time) - timeToMinutes(b.start_time));

  return active.map((item) => {
    if (item.status === 'in_chair') {
      return { ...item, waitMinutes: 0 };
    }
    const startMins = timeToMinutes(item.start_time);
    const diff = Math.max(0, startMins - nowMins);
    return { ...item, waitMinutes: diff };
  });
                                }
  
