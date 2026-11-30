import {
  action,
  Action,
  KeyDownEvent,
  KeyUpEvent,
  SingletonAction,
  WillAppearEvent,
  WillDisappearEvent
} from "@elgato/streamdeck";
import { GestureTracker } from "../utils/gesture-tracker";
import {
  createInitialPomodoroState,
  hardReset,
  PomodoroState,
  renderPomodoroKey,
  resetCurrentInterval,
  tickPomodoro,
  toggleStartPause
} from "./pomodoro-state";

export type PomodoroActionSettings = {
  // Reserved for future configurable settings
};

/**
 * Action class for the Pomodoro Timer supporting single tap, double tap, and long press.
 */
@action({ UUID: "com.marcotello.productivity.pomodoro" })
export class PomodoroAction extends SingletonAction<PomodoroActionSettings> {
  private states = new Map<string, PomodoroState>();
  private trackers = new Map<string, GestureTracker>();
  private intervals = new Map<string, NodeJS.Timeout>();

  /**
   * Retrieves or initializes the state for a specific action instance.
   */
  public getState(actionId: string): PomodoroState {
    let state = this.states.get(actionId);
    if (!state) {
      state = createInitialPomodoroState();
      this.states.set(actionId, state);
    }
    return state;
  }

  /**
   * Sets the state for a specific action instance.
   */
  public setState(actionId: string, state: PomodoroState): void {
    this.states.set(actionId, state);
  }

  /**
   * Returns or constructs the gesture tracker for this key.
   */
  private getTracker(actionId: string, actionTarget: Action<PomodoroActionSettings>): GestureTracker {
    let tracker = this.trackers.get(actionId);
    if (!tracker) {
      tracker = new GestureTracker({
        onSingleTap: async () => {
          let state = this.getState(actionId);
          state = toggleStartPause(state);
          this.setState(actionId, state);

          if (state.status === "running") {
            this.startInterval(actionId, actionTarget);
          } else {
            this.stopInterval(actionId);
          }

          await this.updateDisplay(actionId, actionTarget);
        },
        onDoubleTap: async () => {
          let state = this.getState(actionId);
          state = resetCurrentInterval(state);
          this.setState(actionId, state);
          this.stopInterval(actionId);
          await this.updateDisplay(actionId, actionTarget);
        },
        onLongPress: async () => {
          let state = this.getState(actionId);
          state = hardReset(state);
          this.setState(actionId, state);
          this.stopInterval(actionId);
          await this.updateDisplay(actionId, actionTarget);
        }
      });
      this.trackers.set(actionId, tracker);
    }
    return tracker;
  }

  /**
   * Starts the 1-second timer tick interval for active countdowns.
   */
  private startInterval(actionId: string, actionTarget: Action<PomodoroActionSettings>): void {
    this.stopInterval(actionId);

    const interval = setInterval(async () => {
      let state = this.getState(actionId);
      const result = tickPomodoro(state);
      state = result.state;
      this.setState(actionId, state);

      if (state.status !== "running") {
        this.stopInterval(actionId);
      }

      await this.updateDisplay(actionId, actionTarget);
    }, 1000);

    this.intervals.set(actionId, interval);
  }

  /**
   * Clears the timer tick interval for an action instance.
   */
  private stopInterval(actionId: string): void {
    const existing = this.intervals.get(actionId);
    if (existing) {
      clearInterval(existing);
      this.intervals.delete(actionId);
    }
  }

  /**
   * Refreshes the LCD key image.
   */
  public async updateDisplay(actionId: string, actionTarget: Action<PomodoroActionSettings>): Promise<void> {
    const state = this.getState(actionId);
    const svg = renderPomodoroKey(state);
    if (actionTarget.isKey()) {
      await actionTarget.setImage(svg);
    }
  }

  /**
   * Called when the action becomes visible on the Stream Deck.
   */
  override async onWillAppear(ev: WillAppearEvent<PomodoroActionSettings>): Promise<void> {
    await this.updateDisplay(ev.action.id, ev.action);
  }

  /**
   * Called when the action is no longer visible on the Stream Deck.
   */
  override async onWillDisappear(ev: WillDisappearEvent<PomodoroActionSettings>): Promise<void> {
    const tracker = this.trackers.get(ev.action.id);
    if (tracker) {
      tracker.cancel();
      this.trackers.delete(ev.action.id);
    }
    this.stopInterval(ev.action.id);
  }

  /**
   * Called when the key is pressed down.
   */
  override async onKeyDown(ev: KeyDownEvent<PomodoroActionSettings>): Promise<void> {
    this.getTracker(ev.action.id, ev.action).handleKeyDown();
  }

  /**
   * Called when the key is released.
   */
  override async onKeyUp(ev: KeyUpEvent<PomodoroActionSettings>): Promise<void> {
    this.getTracker(ev.action.id, ev.action).handleKeyUp();
  }
}
