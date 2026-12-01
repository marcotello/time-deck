import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  getIsoWeekNumber,
  padZero,
  formatMinutesSeconds,
  formatDeadline,
  getDaysDifference,
  getMsUntilNextMidnight,
  parseCalendarDate,
  getLocalDateKey
} from "../src/utils/date-utils";

describe("date-utils", () => {
  describe("getIsoWeekNumber", () => {
    it("should calculate correct ISO week number for mid-year", () => {
      // 2026-11-29 is a Sunday in Week 48
      const d = new Date(2026, 10, 29);
      assert.equal(getIsoWeekNumber(d), 48);
    });

    it("should roll over ISO week on Monday", () => {
      // 2026-11-30 is Monday of Week 49
      const d = new Date(2026, 10, 30);
      assert.equal(getIsoWeekNumber(d), 49);
    });

    it("should calculate correct ISO week for 2024 start", () => {
      // 2024-01-01 was a Monday in Week 1
      const d = new Date(2024, 0, 1);
      assert.equal(getIsoWeekNumber(d), 1);
    });

    it("should handle ISO week 53 years accurately", () => {
      // 2020-12-31 (Thursday) and 2021-01-01 (Friday) belong to ISO Week 53 of 2020
      assert.equal(getIsoWeekNumber(new Date(2020, 11, 31)), 53);
      assert.equal(getIsoWeekNumber(new Date(2021, 0, 1)), 53);
      assert.equal(getIsoWeekNumber(new Date(2026, 11, 31)), 53);
    });

    it("should handle boundary week 52/53", () => {
      // 2024-12-30 was a Monday in Week 1 of 2025
      const d = new Date(2024, 11, 30);
      assert.equal(getIsoWeekNumber(d), 1);
    });
  });

  describe("padZero", () => {
    it("should pad single digit numbers with zero", () => {
      assert.equal(padZero(5), "05");
      assert.equal(padZero(0), "00");
    });

    it("should leave two-digit numbers unchanged", () => {
      assert.equal(padZero(25), "25");
    });
  });

  describe("formatMinutesSeconds", () => {
    it("should format 25 minutes as 25:00", () => {
      assert.equal(formatMinutesSeconds(1500), "25:00");
    });

    it("should format 5 minutes as 05:00", () => {
      assert.equal(formatMinutesSeconds(300), "05:00");
    });

    it("should format remaining seconds accurately", () => {
      assert.equal(formatMinutesSeconds(65), "01:05");
      assert.equal(formatMinutesSeconds(0), "00:00");
    });
  });

  describe("formatDeadline", () => {
    it("should format future deadline as Xd Xh", () => {
      const now = new Date("2026-11-29T10:00:00Z");
      const target = new Date("2026-12-04T22:00:00Z"); // 5 days, 12 hours later
      const result = formatDeadline(target, now);
      assert.equal(result.text, "5d 12h");
      assert.equal(result.isPast, false);
      assert.equal(result.isZero, false);
    });

    it("should format zero when target matches now", () => {
      const now = new Date("2026-11-29T12:00:00Z");
      const target = new Date("2026-11-29T12:00:00Z");
      const result = formatDeadline(target, now);
      assert.equal(result.text, "0");
      assert.equal(result.isZero, true);
      assert.equal(result.isPast, false);
    });

    it("should format future deadline under 24 hours as Xh", () => {
      const now = new Date("2026-11-29T10:00:00Z");
      const target = new Date("2026-11-29T18:00:00Z"); // 8 hours later
      const result = formatDeadline(target, now);
      assert.equal(result.text, "8h");
      assert.equal(result.isPast, false);
    });

    it("should format future deadline under 1 hour as Xm", () => {
      const now = new Date("2026-11-29T10:00:00Z");
      const target = new Date("2026-11-29T10:45:00Z"); // 45 minutes later
      const result = formatDeadline(target, now);
      assert.equal(result.text, "45m");
      assert.equal(result.isPast, false);
    });

    it("should format overdue deadline under 1 hour as -Xm", () => {
      const now = new Date("2026-11-29T10:30:00Z");
      const target = new Date("2026-11-29T10:05:00Z"); // 25 minutes ago
      const result = formatDeadline(target, now);
      assert.equal(result.text, "-25m");
      assert.equal(result.isPast, true);
    });

    it("should format negative hours for overdue deadline under 24 hours", () => {
      const now = new Date("2026-11-29T15:00:00Z");
      const target = new Date("2026-11-29T12:00:00Z"); // 3 hours ago
      const result = formatDeadline(target, now);
      assert.equal(result.text, "-3h");
      assert.equal(result.isPast, true);
      assert.equal(result.isZero, false);
    });

    it("should format negative days and hours for overdue deadline over 24 hours", () => {
      const now = new Date("2026-12-01T14:00:00Z");
      const target = new Date("2026-11-29T12:00:00Z"); // 2 days, 2 hours ago
      const result = formatDeadline(target, now);
      assert.equal(result.text, "-2d 2h");
      assert.equal(result.isPast, true);
    });
  });

  describe("getDaysDifference", () => {
    it("should return 0 for same calendar day", () => {
      const d1 = new Date(2026, 10, 29, 8, 0);
      const d2 = new Date(2026, 10, 29, 22, 30);
      assert.equal(getDaysDifference(d1, d2), 0);
    });

    it("should return positive days for future dates", () => {
      const from = new Date(2026, 10, 29);
      const target = new Date(2026, 11, 25); // Christmas 2026
      assert.equal(getDaysDifference(target, from), 26);
    });

    it("should return negative days for past dates", () => {
      const from = new Date(2026, 10, 29);
      const target = new Date(2026, 10, 20);
      assert.equal(getDaysDifference(target, from), -9);
    });
  });

  describe("getMsUntilNextMidnight", () => {
    it("should return 1000ms when 1 second before midnight", () => {
      const d = new Date(2026, 10, 30, 23, 59, 59, 0);
      assert.equal(getMsUntilNextMidnight(d), 1000);
    });

    it("should return 60000ms when 1 minute before midnight", () => {
      const d = new Date(2026, 10, 30, 23, 59, 0, 0);
      assert.equal(getMsUntilNextMidnight(d), 60_000);
    });

    it("should return 24 hours when exactly at midnight", () => {
      const d = new Date(2026, 10, 30, 0, 0, 0, 0);
      assert.equal(getMsUntilNextMidnight(d), 86_400_000);
    });
  });

  describe("parseCalendarDate", () => {
    it("should parse valid YYYY-MM-DD into local midnight without UTC shift", () => {
      const parsed = parseCalendarDate("2026-12-25");
      assert.ok(parsed);
      assert.equal(parsed.getFullYear(), 2026);
      assert.equal(parsed.getMonth(), 11);
      assert.equal(parsed.getDate(), 25);
      assert.equal(parsed.getHours(), 0);
    });

    it("should reject invalid calendar dates and malformed strings", () => {
      assert.equal(parseCalendarDate(undefined), null);
      assert.equal(parseCalendarDate(""), null);
      assert.equal(parseCalendarDate("2026-02-30"), null);
      assert.equal(parseCalendarDate("12/25/2026"), null);
    });
  });

  describe("getLocalDateKey", () => {
    it("should format local date as zero-padded YYYY-MM-DD", () => {
      const d = new Date(2026, 0, 5, 22, 15, 0);
      assert.equal(getLocalDateKey(d), "2026-01-05");
    });
  });
});
