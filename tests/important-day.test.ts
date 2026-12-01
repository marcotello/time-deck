import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  formatEventLabel,
  IMPORTANT_DAY_CELEBRATION_BG,
  IMPORTANT_DAY_DEFAULT_BG,
  IMPORTANT_DAY_PASSED_BG,
  ImportantDayAction,
  renderImportantDayKey
} from "../src/actions/important-day";

describe("Important Day Action & Rendering", () => {
  describe("formatEventLabel", () => {
    it("should default to EVENT when missing or blank", () => {
      assert.equal(formatEventLabel(undefined), "EVENT");
      assert.equal(formatEventLabel("   "), "EVENT");
    });

    it("should keep short event names intact and truncate overly long names", () => {
      assert.equal(formatEventLabel("Birthday"), "Birthday");
      assert.equal(formatEventLabel("  Anniversary  "), "Anniversary");
      assert.equal(formatEventLabel("Super Long Conference Name"), "Super Long Co…");
    });
  });

  describe("renderImportantDayKey", () => {
    it("should render event name in small font and plural days remaining countdown", () => {
      const svg = renderImportantDayKey("Christmas", 14);
      const decoded = decodeURIComponent(svg);
      assert.ok(svg.startsWith("data:image/svg+xml;utf8,"));
      assert.ok(decoded.includes(`fill="${IMPORTANT_DAY_DEFAULT_BG}"`));
      assert.ok(decoded.includes(">Christmas<"));
      assert.ok(decoded.includes(">14 days<"));
    });

    it("should render singular '1 day' when 1 day remains", () => {
      const svg = renderImportantDayKey("Launch", 1);
      const decoded = decodeURIComponent(svg);
      assert.ok(decoded.includes(">Launch<"));
      assert.ok(decoded.includes(">1 day<"));
    });

    it("should render celebratory highlight state on target date (0 days)", () => {
      const svg = renderImportantDayKey("Mom Birthday", 0);
      const decoded = decodeURIComponent(svg);
      assert.ok(decoded.includes(`fill="${IMPORTANT_DAY_CELEBRATION_BG}"`));
      assert.ok(decoded.includes(">Mom Birthday<"));
      assert.ok(decoded.includes(">TODAY!<"));
      assert.ok(decoded.includes(">★ ★ ★<"));
    });

    it("should render muted passed state for past calendar dates", () => {
      const svg = renderImportantDayKey("Release", -3);
      const decoded = decodeURIComponent(svg);
      assert.ok(decoded.includes(`fill="${IMPORTANT_DAY_PASSED_BG}"`));
      assert.ok(decoded.includes(">Release<"));
      assert.ok(decoded.includes(">3d ago<"));
      assert.ok(decoded.includes(">PASSED<"));
    });
  });

  describe("ImportantDayAction updateDisplay rollover behavior", () => {
    it("should render placeholder when targetDate is missing or invalid", async () => {
      const actionInstance = new ImportantDayAction();
      const renderedImages: string[] = [];

      const mockKeyAction = {
        id: "day-key-unconfigured",
        isKey: () => true,
        setImage: async (img: string) => {
          renderedImages.push(img);
        }
      };

      const updated = await actionInstance.updateDisplay(
        mockKeyAction as never,
        { eventName: "Trip", targetDate: "" },
        true,
        new Date(2026, 10, 30)
      );
      assert.equal(updated, true);
      assert.equal(renderedImages.length, 1);
      const decoded = decodeURIComponent(renderedImages[0]);
      assert.ok(decoded.includes(">Trip<"));
      assert.ok(decoded.includes(">SET DATE<"));
    });

    it("should skip unchanged calendar day when force=false and transition to TODAY! on midnight rollover", async () => {
      const actionInstance = new ImportantDayAction();
      const renderedImages: string[] = [];

      const mockKeyAction = {
        id: "day-key-1",
        isKey: () => true,
        setImage: async (img: string) => {
          renderedImages.push(img);
        }
      };

      const settings = { eventName: "Birthday", targetDate: "2026-12-01" };
      const dayBefore = new Date(2026, 10, 30, 23, 59, 0);
      const targetDay = new Date(2026, 11, 1, 0, 0, 1);
      const dayAfter = new Date(2026, 11, 2, 0, 0, 1);

      // Initial render: 1 day left
      const first = await actionInstance.updateDisplay(mockKeyAction as never, settings, true, dayBefore);
      assert.equal(first, true);
      assert.equal(renderedImages.length, 1);
      assert.ok(decodeURIComponent(renderedImages[0]).includes(">1 day<"));

      // Same day check (force=false) -> skipped
      const skipped = await actionInstance.updateDisplay(mockKeyAction as never, settings, false, dayBefore);
      assert.equal(skipped, false);
      assert.equal(renderedImages.length, 1);

      // Midnight rollover into target date -> TODAY! celebration
      const arrived = await actionInstance.updateDisplay(mockKeyAction as never, settings, false, targetDay);
      assert.equal(arrived, true);
      assert.equal(renderedImages.length, 2);
      const arrivedSvg = decodeURIComponent(renderedImages[1]);
      assert.ok(arrivedSvg.includes(">TODAY!<"));
      assert.ok(arrivedSvg.includes(`fill="${IMPORTANT_DAY_CELEBRATION_BG}"`));

      // Midnight rollover into day after -> PASSED state
      const passed = await actionInstance.updateDisplay(mockKeyAction as never, settings, false, dayAfter);
      assert.equal(passed, true);
      assert.equal(renderedImages.length, 3);
      const passedSvg = decodeURIComponent(renderedImages[2]);
      assert.ok(passedSvg.includes(">1 day ago<"));
      assert.ok(passedSvg.includes(">PASSED<"));
    });

    it("should ignore non-key actions gracefully", async () => {
      const actionInstance = new ImportantDayAction();
      const mockDialAction = {
        id: "dial-1",
        isKey: () => false
      };

      const result = await actionInstance.updateDisplay(mockDialAction as never, {}, true);
      assert.equal(result, false);
    });
  });
});
