import { action, SingletonAction, WillAppearEvent } from "@elgato/streamdeck";
import {
  createInitialPomodoroState,
  PomodoroState,
  renderPomodoroKey
} from "./pomodoro-state";

export type PomodoroActionSettings = {
  // Reserved for future settings
};

/**
 * Action class for the Pomodoro Timer.
 */
@action({ UUID: "com.marcotello.productivity.pomodoro" })
export class PomodoroAction extends SingletonAction<PomodoroActionSettings> {
  private states = new Map<string, PomodoroState>();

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
   * Called when the action becomes visible on the Stream Deck.
   */
  override async onWillAppear(ev: WillAppearEvent<PomodoroActionSettings>): Promise<void> {
    const state = this.getState(ev.action.id);
    const svg = renderPomodoroKey(state);
    if (ev.action.isKey()) {
      await ev.action.setImage(svg);
    }
  }
}
