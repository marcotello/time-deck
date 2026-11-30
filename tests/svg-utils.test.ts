import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createKeySvg, escapeXml } from "../src/utils/svg-utils.ts";

describe("svg-utils", () => {
  describe("escapeXml", () => {
    it("should escape special characters", () => {
      assert.equal(escapeXml(`A & B < C > "D" 'E'`), "A &amp; B &lt; C &gt; &quot;D&quot; &apos;E&apos;");
    });
  });

  describe("createKeySvg", () => {
    it("should return a valid data URI", () => {
      const svg = createKeySvg({ backgroundColor: "#ff0000" });
      assert.ok(svg.startsWith("data:image/svg+xml;utf8,"));
      const decoded = decodeURIComponent(svg.replace("data:image/svg+xml;utf8,", ""));
      assert.ok(decoded.includes('fill="#ff0000"'));
      assert.ok(decoded.includes('viewBox="0 0 144 144"'));
    });

    it("should include top, center, and bottom text elements when specified", () => {
      const svg = createKeySvg({
        backgroundColor: "#112233",
        topText: "0/4",
        centerText: "25:00",
        bottomText: "WORK"
      });
      const decoded = decodeURIComponent(svg.replace("data:image/svg+xml;utf8,", ""));
      assert.ok(decoded.includes(">0/4<"));
      assert.ok(decoded.includes(">25:00<"));
      assert.ok(decoded.includes(">WORK<"));
    });

    it("should handle custom text colors and sizes", () => {
      const svg = createKeySvg({
        centerText: {
          text: "48",
          fill: "#00ffcc",
          fontSize: 48
        }
      });
      const decoded = decodeURIComponent(svg.replace("data:image/svg+xml;utf8,", ""));
      assert.ok(decoded.includes('fill="#00ffcc"'));
      assert.ok(decoded.includes('font-size="48"'));
      assert.ok(decoded.includes(">48<"));
    });
  });
});
