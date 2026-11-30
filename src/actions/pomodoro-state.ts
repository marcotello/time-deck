import { formatMinutesSeconds } from "../utils/date-utils";
import { createKeySvg } from "../utils/svg-utils";

export type PomodoroPhase = "work" | "break";
export type PomodoroStatus = "idle" | "running" | "paused";

export interface PomodoroState {
  phase: PomodoroPhase;
  status: PomodoroStatus;
  remainingSeconds: number;
  currentCycle: number;
  totalCycles: number;
  workDuration: number;
  breakDuration: number;
  alertRemainingSeconds: number; // Active countdown for the 10-second red alert
}

export const DEFAULT_WORK_DURATION = 25 * 60; // 25 minutes = 1500 seconds
export const DEFAULT_BREAK_DURATION = 5 * 60;  // 5 minutes = 300 seconds
export const DEFAULT_TOTAL_CYCLES = 4;
export const ALERT_DURATION = 10;              // 10 seconds red alert

/**
 * Creates a clean initial Pomodoro state.
 */
export function createInitialPomodoroState(overrides?: Partial<PomodoroState>): PomodoroState {
  return {
    phase: "work",
    status: "idle",
    remainingSeconds: DEFAULT_WORK_DURATION,
    currentCycle: 0,
    totalCycles: DEFAULT_TOTAL_CYCLES,
    workDuration: DEFAULT_WORK_DURATION,
    breakDuration: DEFAULT_BREAK_DURATION,
    alertRemainingSeconds: 0,
    ...overrides
  };
}

/**
 * Toggles running vs paused state.
 */
export function toggleStartPause(state: PomodoroState): PomodoroState {
  if (state.status === "running") {
    return { ...state, status: "paused" };
  }
  return { ...state, status: "running" };
}

/**
 * Resets current countdown to work duration while preserving cycle count.
 */
export function resetCurrentInterval(state: PomodoroState): PomodoroState {
  return {
    ...state,
    phase: "work",
    status: "idle",
    remainingSeconds: state.workDuration,
    alertRemainingSeconds: 0
  };
}

/**
 * Performs a hard reset: resets timer to work duration and cycle count back to 0.
 */
export function hardReset(state: PomodoroState): PomodoroState {
  return {
    ...state,
    phase: "work",
    status: "idle",
    remainingSeconds: state.workDuration,
    currentCycle: 0,
    alertRemainingSeconds: 0
  };
}

export interface TickResult {
  state: PomodoroState;
  event?: "work_completed" | "break_completed" | "alert_tick";
}

/**
 * Advances the state by 1 second.
 */
export function tickPomodoro(state: PomodoroState): TickResult {
  if (state.status !== "running") {
    return { state };
  }

  // Handle active red alert decay
  let nextAlertRemaining = state.alertRemainingSeconds;
  if (nextAlertRemaining > 0) {
    nextAlertRemaining -= 1;
  }

  const nextRemaining = state.remainingSeconds - 1;

  if (nextRemaining > 0) {
    return {
      state: {
        ...state,
        remainingSeconds: nextRemaining,
        alertRemainingSeconds: nextAlertRemaining
      }
    };
  }

  // When timer reaches 0
  if (state.phase === "work") {
    // 25-minute cycle reached 0: switch to 5-minute break and trigger red alert for 10 seconds
    return {
      state: {
        ...state,
        phase: "break",
        status: "running",
        remainingSeconds: state.breakDuration,
        alertRemainingSeconds: ALERT_DURATION
      },
      event: "work_completed"
    };
  }

  // 5-minute break reached 0: stop, reset to work duration, increment cycle count, wait for single press
  const nextCycle = state.currentCycle + 1;
  const targetCycle = nextCycle > state.totalCycles ? 0 : nextCycle;
  return {
    state: {
      ...state,
      phase: "work",
      status: "idle",
      remainingSeconds: state.workDuration,
      currentCycle: targetCycle,
      alertRemainingSeconds: 0
    },
    event: "break_completed"
  };
}

/**
 * Renders the Pomodoro LCD key state as an SVG data URI.
 */
export function renderPomodoroKey(state: PomodoroState): string {
  // Cycle counter display on top (e.g. "0/4")
  const topText = `${state.currentCycle}/${state.totalCycles}`;

  // Center countdown text:
  // Show "25" when idle at full 25 min; otherwise show "MM:SS"
  let centerText: string;
  if (state.status === "idle" && state.phase === "work" && state.remainingSeconds === state.workDuration) {
    centerText = "25";
  } else {
    centerText = formatMinutesSeconds(state.remainingSeconds);
  }

  // Determine background color
  let backgroundColor = "#121214"; // Default dark slate
  if (state.alertRemainingSeconds > 0) {
    backgroundColor = "#dc2626"; // Vibrant red alert
  } else if (state.phase === "break") {
    backgroundColor = "#1e3a5f"; // Deep navy for break
  } else if (state.status === "paused") {
    backgroundColor = "#27272a"; // Muted zinc for paused
  }

  // Determine bottom label
  let bottomLabel = "";
  if (state.alertRemainingSeconds > 0) {
    bottomLabel = "BREAK START";
  } else if (state.phase === "break") {
    bottomLabel = state.status === "paused" ? "PAUSED" : "BREAK";
  } else if (state.status === "paused") {
    bottomLabel = "PAUSED";
  }

  return createKeySvg({
    backgroundColor,
    topText: {
      text: topText,
      fill: state.alertRemainingSeconds > 0 ? "#ffffff" : "#94a3b8",
      fontSize: 22,
      fontWeight: "700"
    },
    centerText: {
      text: centerText,
      fill: "#ffffff",
      fontSize: centerText.length <= 2 ? 46 : 34,
      fontWeight: "800"
    },
    bottomText: bottomLabel ? {
      text: bottomLabel,
      fill: state.alertRemainingSeconds > 0 ? "#ffffff" : "#38bdf8",
      fontSize: 14,
      fontWeight: "600"
    } : undefined
  });
}
