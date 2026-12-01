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
 * - When target is reached and within the first minute (0 to -59 seconds): text = "0", isZero = true
 * - When target is in the future:
 *     - If >= 1 day: "Xd Xh"
 *     - If < 1 day and >= 1 hour: "Xh"
 *     - If < 1 hour: "Xm"
 * - When target is overdue (<= -60 seconds):
 *     - If >= 1 day overdue: "-Xd Xh"
 *     - If < 1 day overdue and >= 1 hour: "-Xh"
 *     - If < 1 hour overdue: "-Xm"
 */
export function formatDeadline(targetDate: Date, fromDate: Date = new Date()): DeadlineResult {
  const diffMs = targetDate.getTime() - fromDate.getTime();
  const diffSeconds = Math.round(diffMs / 1000);

  // Deadline arrival window (from exact 0 up to 59 seconds elapsed)
  if (diffSeconds <= 0 && diffSeconds > -60) {
    return {
      text: "0",
      isPast: false,
      isZero: true,
      diffSeconds
    };
  }

  if (diffSeconds > 0) {
    const days = Math.floor(diffSeconds / 86_400);
    const hours = Math.floor((diffSeconds % 86_400) / 3600);

    if (days > 0) {
      return {
        text: `${days}d ${hours}h`,
        isPast: false,
        isZero: false,
        diffSeconds
      };
    }

    if (hours > 0) {
      return {
        text: `${hours}h`,
        isPast: false,
        isZero: false,
        diffSeconds
      };
    }

    const minutes = Math.floor(diffSeconds / 60);
    return {
      text: `${minutes}m`,
      isPast: false,
      isZero: false,
      diffSeconds
    };
  }

  // Overdue / Past deadline (diffSeconds <= -60)
  const overdueSeconds = Math.abs(diffSeconds);
  const overdueDays = Math.floor(overdueSeconds / 86_400);
  const overdueHours = Math.floor((overdueSeconds % 86_400) / 3600);

  let text: string;
  if (overdueDays > 0) {
    text = `-${overdueDays}d ${overdueHours}h`;
  } else if (overdueHours > 0) {
    text = `-${overdueHours}h`;
  } else {
    const overdueMinutes = Math.floor(overdueSeconds / 60);
    text = `-${overdueMinutes}m`;
  }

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

/**
 * Calculates the number of milliseconds remaining until the next local midnight (00:00:00.000).
 */
export function getMsUntilNextMidnight(fromDate: Date = new Date()): number {
  const nextMidnight = new Date(
    fromDate.getFullYear(),
    fromDate.getMonth(),
    fromDate.getDate() + 1,
    0,
    0,
    0,
    0
  );
  return Math.max(0, nextMidnight.getTime() - fromDate.getTime());
}

const CALENDAR_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Parses an HTML date input string ("YYYY-MM-DD") into a local-midnight Date object,
 * avoiding UTC timezone shift bugs. Returns null if the format or calendar date is invalid.
 */
export function parseCalendarDate(dateStr: string | undefined): Date | null {
  if (!dateStr) {
    return null;
  }

  const match = CALENDAR_DATE_REGEX.exec(dateStr.trim());
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }

  return parsed;
}

/**
 * Returns a local calendar day key ("YYYY-MM-DD") for change detection across midnight rollovers.
 */
export function getLocalDateKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${padZero(date.getMonth() + 1)}-${padZero(date.getDate())}`;
}
