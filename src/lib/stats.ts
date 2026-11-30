// Points and weekly streak are derived from submitted photos and received reactions, not stored separately
export const POINTS_PER_REACTION = 5;

// Returns the timestamp for Monday at 00:00 of the week containing `d`
function weekStart(d: Date): number {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x.getTime();
}

// Number of consecutive weeks (up to the current one) with at least one completed challenge.
// If no challenge has been completed yet this week, the streak stays active until the week ends.
export function weeklyStreak(dates: Date[], now = new Date()): number {
  const weeks = new Set(dates.map(weekStart));
  const cursor = new Date(weekStart(now));
  if (!weeks.has(cursor.getTime())) cursor.setDate(cursor.getDate() - 7);
  let count = 0;
  while (weeks.has(cursor.getTime())) {
    count++;
    cursor.setDate(cursor.getDate() - 7);
  }
  return count;
}
