/**
 * Pure date calculation utilities with zero external dependencies.
 */

/**
 * Calculates the ISO 8601 week number for a given date.
 * ISO weeks start on Monday, and week 1 is the week with the first Thursday of the Gregorian year.
 */
export function getIsoWeekNumber(date: Date = new Date()): number {
  const target = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  // Day of week in ISO standard: Monday = 1, ..., Sunday = 7
  const dayOfWeek = (target.getUTCDay() + 6) % 7 + 1;
  // Move to nearest Thursday: current date + 4 - dayOfWeek
  target.setUTCDate(target.getUTCDate() + 4 - dayOfWeek);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const diffDays = Math.floor((target.getTime() - yearStart.getTime()) / 86_400_000);
  return Math.floor(diffDays / 7) + 1;
}

/**
 * Pads a number with leading zeroes to the specified length.
 */
export function padZero(num: number, length: number = 2): string {
  return String(Math.max(0, Math.floor(num))).padStart(length, "0");
}

/**
 * Formats a duration in seconds as "MM:SS" (e.g. 1500 -> "25:00", 65 -> "01:05").
 */
export function formatMinutesSeconds(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(clamped / 60);
  const seconds = clamped % 60;
  return `${padZero(minutes)}:${padZero(seconds)}`;
}

export interface DeadlineResult {
  text: string;
  isPast: boolean;
  isZero: boolean;
  diffSeconds: number;
}

/**
 * Calculates the remaining time or overdue duration for a target deadline.
 * - If target is reached (within +/- 1 second): text = "0", isZero = true
 * - If target is in the future: text = "Xd Xh", isPast = false
 * - If target is in the past: text = "-Xh" or "-Xd Xh", isPast = true
 */
export function formatDeadline(targetDate: Date, fromDate: Date = new Date()): DeadlineResult {
  const diffMs = targetDate.getTime() - fromDate.getTime();
  const diffSeconds = Math.round(diffMs / 1000);

  if (diffSeconds === 0) {
    return {
      text: "0",
      isPast: false,
      isZero: true,
      diffSeconds: 0
    };
  }

  if (diffSeconds > 0) {
    const days = Math.floor(diffSeconds / 86_400);
    const hours = Math.floor((diffSeconds % 86_400) / 3600);
    return {
      text: `${days}d ${hours}h`,
      isPast: false,
      isZero: false,
      diffSeconds
    };
  }

  // Overdue / Past deadline
  const overdueSeconds = Math.abs(diffSeconds);
  const overdueDays = Math.floor(overdueSeconds / 86_400);
  const overdueHours = Math.floor((overdueSeconds % 86_400) / 3600);

  const text = overdueDays > 0 ? `-${overdueDays}d ${overdueHours}h` : `-${overdueHours}h`;

  return {
    text,
    isPast: true,
    isZero: false,
    diffSeconds
  };
}

/**
 * Calculates the calendar day difference between a target date and a baseline date.
 * Ignores the time component (compares at UTC midnight).
 * - Returns 0 if both dates are on the same calendar day.
 * - Returns > 0 if targetDate is in the future.
 * - Returns < 0 if targetDate is in the past.
 */
export function getDaysDifference(targetDate: Date, fromDate: Date = new Date()): number {
  const targetUtc = Date.UTC(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate());
  const fromUtc = Date.UTC(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  return Math.round((targetUtc - fromUtc) / 86_400_000);
}
