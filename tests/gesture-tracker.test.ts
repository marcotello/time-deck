import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { GestureTracker } from "../src/utils/gesture-tracker";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe("GestureTracker", () => {
  it("should detect a single tap", async () => {
    let singleTaps = 0;
    let doubleTaps = 0;
    let longPresses = 0;

    const tracker = new GestureTracker(
      {
        onSingleTap: () => { singleTaps++; },
        onDoubleTap: () => { doubleTaps++; },
        onLongPress: () => { longPresses++; }
      },
      { doubleTapThresholdMs: 50, longPressThresholdMs: 200 }
    );

    // Tap and release quickly
    tracker.handleKeyDown();
    await sleep(10);
    tracker.handleKeyUp();

    // Before threshold, single tap not fired yet
    assert.equal(singleTaps, 0);

    // Wait for threshold to elapse
    await sleep(60);

    assert.equal(singleTaps, 1);
    assert.equal(doubleTaps, 0);
    assert.equal(longPresses, 0);
  });

  it("should detect a double tap and not trigger single tap", async () => {
    let singleTaps = 0;
    let doubleTaps = 0;
    let longPresses = 0;

    const tracker = new GestureTracker(
      {
        onSingleTap: () => { singleTaps++; },
        onDoubleTap: () => { doubleTaps++; },
        onLongPress: () => { longPresses++; }
      },
      { doubleTapThresholdMs: 100, longPressThresholdMs: 300 }
    );

    // Tap 1
    tracker.handleKeyDown();
    await sleep(20);
    tracker.handleKeyUp();

    // Tap 2 arrives before 100ms threshold
    await sleep(30);
    tracker.handleKeyDown();
    await sleep(20);
    tracker.handleKeyUp();

    assert.equal(doubleTaps, 1);
    assert.equal(singleTaps, 0);
    assert.equal(longPresses, 0);

    // Ensure single tap doesn't fire later
    await sleep(120);
    assert.equal(singleTaps, 0);
  });

  it("should detect a long press and ignore subsequent keyUp", async () => {
    let singleTaps = 0;
    let doubleTaps = 0;
    let longPresses = 0;

    const tracker = new GestureTracker(
      {
        onSingleTap: () => { singleTaps++; },
        onDoubleTap: () => { doubleTaps++; },
        onLongPress: () => { longPresses++; }
      },
      { doubleTapThresholdMs: 50, longPressThresholdMs: 100 }
    );

    tracker.handleKeyDown();
    // Hold beyond long press threshold
    await sleep(130);

    assert.equal(longPresses, 1);
    assert.equal(singleTaps, 0);
    assert.equal(doubleTaps, 0);

    // Release after long press
    tracker.handleKeyUp();
    await sleep(70);

    // Still no extra taps
    assert.equal(longPresses, 1);
    assert.equal(singleTaps, 0);
    assert.equal(doubleTaps, 0);
  });

  it("should cancel pending timers on cancel()", async () => {
    let singleTaps = 0;

    const tracker = new GestureTracker(
      {
        onSingleTap: () => { singleTaps++; },
        onDoubleTap: () => {},
        onLongPress: () => {}
      },
      { doubleTapThresholdMs: 50, longPressThresholdMs: 100 }
    );

    tracker.handleKeyDown();
    tracker.handleKeyUp();
    tracker.cancel();

    await sleep(70);
    assert.equal(singleTaps, 0);
  });
});
