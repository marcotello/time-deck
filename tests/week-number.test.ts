import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_WEEK_BG_COLOR,
  DEFAULT_WEEK_TEXT_COLOR,
  renderWeekNumberKey,
  resolveColor,
  WeekNumberAction
} from "../src/actions/week-number";

describe("Week Number Action & Rendering", () => {
  describe("resolveColor", () => {
    it("should accept valid 6-digit hex colors", () => {
      assert.equal(resolveColor("#0ea5e9", "#000000"), "#0ea5e9");
      assert.equal(resolveColor("  #AABBCC  ", "#000000"), "#AABBCC");
    });

    it("should fall back when color is missing or invalid", () => {
      assert.equal(resolveColor(undefined, DEFAULT_WEEK_BG_COLOR), DEFAULT_WEEK_BG_COLOR);
      assert.equal(resolveColor("", DEFAULT_WEEK_BG_COLOR), DEFAULT_WEEK_BG_COLOR);
      assert.equal(resolveColor("not-a-color", DEFAULT_WEEK_TEXT_COLOR), DEFAULT_WEEK_TEXT_COLOR);
      assert.equal(resolveColor("#fff", DEFAULT_WEEK_TEXT_COLOR), DEFAULT_WEEK_TEXT_COLOR);
    });
  });

  describe("renderWeekNumberKey", () => {
    it("should render week number with default styling", () => {
      const svg = renderWeekNumberKey(49);
      const decoded = decodeURIComponent(svg);
      assert.ok(svg.startsWith("data:image/svg+xml;utf8,"));
      assert.ok(decoded.includes(`fill="${DEFAULT_WEEK_BG_COLOR}"`));
      assert.ok(decoded.includes(`fill="${DEFAULT_WEEK_TEXT_COLOR}"`));
      assert.ok(decoded.includes(">WEEK<"));
      assert.ok(decoded.includes(">49<"));
    });

    it("should render custom background and text colors", () => {
      const svg = renderWeekNumberKey(1, {
        backgroundColor: "#0f172a",
        textColor: "#38bdf8"
      });
      const decoded = decodeURIComponent(svg);
      assert.ok(decoded.includes('fill="#0f172a"'));
      assert.ok(decoded.includes('fill="#38bdf8"'));
      assert.ok(decoded.includes(">1<"));
    });
  });

  describe("WeekNumberAction updateDisplay rollover behavior", () => {
    it("should render on first update, skip unchanged week when force=false, and re-render on week rollover", async () => {
      const actionInstance = new WeekNumberAction();
      const renderedImages: string[] = [];

      const mockKeyAction = {
        id: "week-key-1",
        isKey: () => true,
        setImage: async (img: string) => {
          renderedImages.push(img);
        }
      };

      const sundayWeek48 = new Date(2026, 10, 29, 23, 59, 0);
      const mondayWeek49 = new Date(2026, 10, 30, 0, 0, 1);

      // Initial forced render (Week 48)
      const first = await actionInstance.updateDisplay(mockKeyAction as never, {}, true, sundayWeek48);
      assert.equal(first, true);
      assert.equal(renderedImages.length, 1);
      assert.ok(decodeURIComponent(renderedImages[0]).includes(">48<"));

      // Non-forced tick still in Week 48 -> skips redundant IPC call
      const skipped = await actionInstance.updateDisplay(mockKeyAction as never, {}, false, sundayWeek48);
      assert.equal(skipped, false);
      assert.equal(renderedImages.length, 1);

      // Non-forced tick after midnight rollover into Week 49 -> updates image!
      const rolledOver = await actionInstance.updateDisplay(mockKeyAction as never, {}, false, mondayWeek49);
      assert.equal(rolledOver, true);
      assert.equal(renderedImages.length, 2);
      assert.ok(decodeURIComponent(renderedImages[1]).includes(">49<"));

      // Forced render on settings update -> updates image even within same week
      const settingsUpdated = await actionInstance.updateDisplay(
        mockKeyAction as never,
        { backgroundColor: "#2563eb", textColor: "#fef08a" },
        true,
        mondayWeek49
      );
      assert.equal(settingsUpdated, true);
      assert.equal(renderedImages.length, 3);
      assert.ok(decodeURIComponent(renderedImages[2]).includes('fill="#2563eb"'));
      assert.ok(decodeURIComponent(renderedImages[2]).includes('fill="#fef08a"'));
    });

    it("should ignore non-key actions gracefully", async () => {
      const actionInstance = new WeekNumberAction();
      const mockDialAction = {
        id: "dial-1",
        isKey: () => false
      };

      const result = await actionInstance.updateDisplay(mockDialAction as never, {}, true);
      assert.equal(result, false);
    });
  });
});
