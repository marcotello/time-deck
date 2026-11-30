import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { formatDeadline } from "../src/utils/date-utils";
import { renderDeadlineKey } from "../src/actions/deadline";

describe("Deadline Action & Visual Logic", () => {
  describe("formatDeadline transitions", () => {
    it("should report zero with isZero=true during arrival window (0s to 59s)", () => {
      const now = new Date("2026-11-30T12:00:30Z");
      const target = new Date("2026-11-30T12:00:00Z"); // 30 seconds ago
      const result = formatDeadline(target, now);
      assert.equal(result.isZero, true);
      assert.equal(result.isPast, false);
      assert.equal(result.text, "0");
    });

    it("should report overdue with isPast=true and negative text after 60s", () => {
      const now = new Date("2026-11-30T12:01:05Z");
      const target = new Date("2026-11-30T12:00:00Z"); // 65 seconds ago
      const result = formatDeadline(target, now);
      assert.equal(result.isZero, false);
      assert.equal(result.isPast, true);
      assert.equal(result.text, "-1m");
    });

    it("should format multi-hour negative counts when overdue", () => {
      const now = new Date("2026-11-30T15:00:00Z");
      const target = new Date("2026-11-30T12:00:00Z"); // 3 hours ago
      const result = formatDeadline(target, now);
      assert.equal(result.isPast, true);
      assert.equal(result.text, "-3h");
    });

    it("should format multi-day negative counts when overdue", () => {
      const now = new Date("2026-12-02T16:00:00Z");
      const target = new Date("2026-11-30T12:00:00Z"); // 2 days, 4 hours ago
      const result = formatDeadline(target, now);
      assert.equal(result.isPast, true);
      assert.equal(result.text, "-2d 4h");
    });
  });

  describe("renderDeadlineKey visual highlights", () => {
    it("should render solid blue background when deadline is reached (0)", () => {
      const svg = renderDeadlineKey("Project Ship", {
        text: "0",
        isPast: false,
        isZero: true,
        diffSeconds: 0
      });
      const decoded = decodeURIComponent(svg);
      assert.ok(decoded.includes('fill="#0284c7"'));
      assert.ok(decoded.includes(">0<"));
      assert.ok(decoded.includes(">REACHED<"));
      assert.ok(decoded.includes(">Project Ship<"));
    });

    it("should render solid red background when deadline is overdue", () => {
      const svg = renderDeadlineKey("Project Ship", {
        text: "-2d 4h",
        isPast: true,
        isZero: false,
        diffSeconds: -187200
      });
      const decoded = decodeURIComponent(svg);
      assert.ok(decoded.includes('fill="#dc2626"'));
      assert.ok(decoded.includes(">-2d 4h<"));
      assert.ok(decoded.includes(">OVERDUE<"));
    });

    it("should render dark background when deadline is in the future", () => {
      const svg = renderDeadlineKey("Project Ship", {
        text: "5d 12h",
        isPast: false,
        isZero: false,
        diffSeconds: 475200
      });
      const decoded = decodeURIComponent(svg);
      assert.ok(decoded.includes('fill="#111827"'));
      assert.ok(decoded.includes(">5d 12h<"));
      assert.ok(!decoded.includes("OVERDUE"));
      assert.ok(!decoded.includes("REACHED"));
    });
  });
});
