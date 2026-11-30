import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  createInitialPomodoroState,
  toggleStartPause,
  resetCurrentInterval,
  hardReset,
  tickPomodoro,
  renderPomodoroKey,
  DEFAULT_WORK_DURATION,
  DEFAULT_BREAK_DURATION
} from "../src/actions/pomodoro-state";

describe("pomodoro-state", () => {
  describe("initial state", () => {
    it("should initialize with 0/4 cycles, 25 min work duration, and idle status", () => {
      const state = createInitialPomodoroState();
      assert.equal(state.currentCycle, 0);
      assert.equal(state.totalCycles, 4);
      assert.equal(state.remainingSeconds, DEFAULT_WORK_DURATION);
      assert.equal(state.status, "idle");
      assert.equal(state.phase, "work");
      assert.equal(state.alertRemainingSeconds, 0);
    });
  });

  describe("toggleStartPause", () => {
    it("should transition from idle to running", () => {
      const state = createInitialPomodoroState();
      const next = toggleStartPause(state);
      assert.equal(next.status, "running");
    });

    it("should transition from running to paused", () => {
      const state = { ...createInitialPomodoroState(), status: "running" as const };
      const next = toggleStartPause(state);
      assert.equal(next.status, "paused");
    });

    it("should transition from paused back to running", () => {
      const state = { ...createInitialPomodoroState(), status: "paused" as const };
      const next = toggleStartPause(state);
      assert.equal(next.status, "running");
    });
  });

  describe("resetCurrentInterval", () => {
    it("should reset time to 25 min and keep existing cycle", () => {
      const state = {
        ...createInitialPomodoroState(),
        currentCycle: 2,
        remainingSeconds: 400,
        status: "running" as const
      };
      const reset = resetCurrentInterval(state);
      assert.equal(reset.currentCycle, 2);
      assert.equal(reset.remainingSeconds, DEFAULT_WORK_DURATION);
      assert.equal(reset.status, "idle");
      assert.equal(reset.phase, "work");
    });
  });

  describe("hardReset", () => {
    it("should reset time to 25 min and reset cycle to 0", () => {
      const state = {
        ...createInitialPomodoroState(),
        currentCycle: 3,
        remainingSeconds: 120,
        status: "running" as const
      };
      const reset = hardReset(state);
      assert.equal(reset.currentCycle, 0);
      assert.equal(reset.remainingSeconds, DEFAULT_WORK_DURATION);
      assert.equal(reset.status, "idle");
    });
  });

  describe("tickPomodoro", () => {
    it("should not decrement if status is idle or paused", () => {
      const idleState = createInitialPomodoroState();
      assert.equal(tickPomodoro(idleState).state.remainingSeconds, DEFAULT_WORK_DURATION);

      const pausedState = { ...idleState, status: "paused" as const };
      assert.equal(tickPomodoro(pausedState).state.remainingSeconds, DEFAULT_WORK_DURATION);
    });

    it("should decrement remainingSeconds when running", () => {
      const runningState = { ...createInitialPomodoroState(), status: "running" as const };
      const result = tickPomodoro(runningState);
      assert.equal(result.state.remainingSeconds, DEFAULT_WORK_DURATION - 1);
    });

    it("should trigger break and 10s red alert when work interval finishes", () => {
      const almostDone = {
        ...createInitialPomodoroState(),
        status: "running" as const,
        phase: "work" as const,
        remainingSeconds: 1
      };
      const result = tickPomodoro(almostDone);
      assert.equal(result.event, "work_completed");
      assert.equal(result.state.phase, "break");
      assert.equal(result.state.status, "running");
      assert.equal(result.state.remainingSeconds, DEFAULT_BREAK_DURATION);
      assert.equal(result.state.alertRemainingSeconds, 10);
    });

    it("should decrement alertRemainingSeconds on subsequent ticks", () => {
      const inAlert = {
        ...createInitialPomodoroState(),
        status: "running" as const,
        phase: "break" as const,
        remainingSeconds: 290,
        alertRemainingSeconds: 8
      };
      const result = tickPomodoro(inAlert);
      assert.equal(result.state.alertRemainingSeconds, 7);
      assert.equal(result.state.remainingSeconds, 289);
    });

    it("should increment cycle, reset to work duration, and stop when break interval finishes", () => {
      const breakFinishing = {
        ...createInitialPomodoroState(),
        currentCycle: 1,
        status: "running" as const,
        phase: "break" as const,
        remainingSeconds: 1,
        alertRemainingSeconds: 0
      };
      const result = tickPomodoro(breakFinishing);
      assert.equal(result.event, "break_completed");
      assert.equal(result.state.phase, "work");
      assert.equal(result.state.status, "idle");
      assert.equal(result.state.remainingSeconds, DEFAULT_WORK_DURATION);
      assert.equal(result.state.currentCycle, 2);
    });

    it("should wrap cycle count from 4/4 back to 0/4 upon completing 4th cycle break", () => {
      const fourthBreakFinishing = {
        ...createInitialPomodoroState(),
        currentCycle: 4,
        totalCycles: 4,
        status: "running" as const,
        phase: "break" as const,
        remainingSeconds: 1,
        alertRemainingSeconds: 0
      };
      const result = tickPomodoro(fourthBreakFinishing);
      assert.equal(result.event, "break_completed");
      assert.equal(result.state.phase, "work");
      assert.equal(result.state.status, "idle");
      assert.equal(result.state.remainingSeconds, DEFAULT_WORK_DURATION);
      assert.equal(result.state.currentCycle, 0);
    });

    it("should decay alertRemainingSeconds from 10 to 0 across 10 ticks", () => {
      let state = {
        ...createInitialPomodoroState(),
        status: "running" as const,
        phase: "break" as const,
        remainingSeconds: 300,
        alertRemainingSeconds: 10
      };

      for (let i = 10; i >= 1; i--) {
        assert.equal(state.alertRemainingSeconds, i);
        state = tickPomodoro(state).state;
      }
      assert.equal(state.alertRemainingSeconds, 0);
    });
    it("should allow resetting from break back to work while preserving cycle on double tap", () => {
      const breakState = {
        ...createInitialPomodoroState(),
        phase: "break" as const,
        status: "running" as const,
        remainingSeconds: 150,
        currentCycle: 3
      };
      const reset = resetCurrentInterval(breakState);
      assert.equal(reset.phase, "work");
      assert.equal(reset.status, "idle");
      assert.equal(reset.remainingSeconds, DEFAULT_WORK_DURATION);
      assert.equal(reset.currentCycle, 3);
    });

    it("should hard reset from break back to 0/4 and 25 min work on long press", () => {
      const breakState = {
        ...createInitialPomodoroState(),
        phase: "break" as const,
        status: "running" as const,
        remainingSeconds: 150,
        currentCycle: 3
      };
      const reset = hardReset(breakState);
      assert.equal(reset.phase, "work");
      assert.equal(reset.status, "idle");
      assert.equal(reset.remainingSeconds, DEFAULT_WORK_DURATION);
      assert.equal(reset.currentCycle, 0);
    });
  });

  describe("renderPomodoroKey", () => {
    it("should render '25' and '0/4' in idle state", () => {
      const state = createInitialPomodoroState();
      const svg = renderPomodoroKey(state);
      const decoded = decodeURIComponent(svg);
      assert.ok(decoded.includes(">0/4<"));
      assert.ok(decoded.includes(">25<"));
      assert.ok(decoded.includes('fill="#121214"'));
    });

    it("should render 'MM:SS' during countdown", () => {
      const state = {
        ...createInitialPomodoroState(),
        status: "running" as const,
        remainingSeconds: 1499
      };
      const svg = renderPomodoroKey(state);
      const decoded = decodeURIComponent(svg);
      assert.ok(decoded.includes(">24:59<"));
    });

    it("should render red background during alert window", () => {
      const state = {
        ...createInitialPomodoroState(),
        status: "running" as const,
        phase: "break" as const,
        remainingSeconds: 300,
        alertRemainingSeconds: 10
      };
      const svg = renderPomodoroKey(state);
      const decoded = decodeURIComponent(svg);
      assert.ok(decoded.includes('fill="#dc2626"'));
      assert.ok(decoded.includes(">BREAK START<"));
    });

    it("should render navy background during break phase", () => {
      const state = {
        ...createInitialPomodoroState(),
        status: "running" as const,
        phase: "break" as const,
        remainingSeconds: 200,
        alertRemainingSeconds: 0
      };
      const svg = renderPomodoroKey(state);
      const decoded = decodeURIComponent(svg);
      assert.ok(decoded.includes('fill="#1e3a5f"'));
      assert.ok(decoded.includes(">BREAK<"));
    });
  });
});
