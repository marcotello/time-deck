import {
  action,
  Action,
  DidReceiveSettingsEvent,
  SingletonAction,
  WillAppearEvent,
  WillDisappearEvent
} from "@elgato/streamdeck";
import { DeadlineResult, formatDeadline } from "../utils/date-utils";
import { createKeySvg } from "../utils/svg-utils";

export type DeadlineSettings = {
  title?: string;
  initialDateTime?: string;
  targetDateTime?: string;
};

/**
 * Generates the SVG key image for the Deadline Counter.
 */
export function renderDeadlineKey(title: string, result: DeadlineResult): string {
  let backgroundColor = "#111827";
  const centerColor = "#ffffff";
  let bottomLabel = "";

  if (result.isZero) {
    backgroundColor = "#0284c7"; // Solid blue highlight when reached
    bottomLabel = "REACHED";
  } else if (result.isPast) {
    backgroundColor = "#dc2626"; // Solid red when overdue
    bottomLabel = "OVERDUE";
  }

  return createKeySvg({
    backgroundColor,
    topText: {
      text: title,
      fill: result.isPast || result.isZero ? "#ffffff" : "#94a3b8",
      fontSize: 18,
      fontWeight: "600"
    },
    centerText: {
      text: result.text,
      fill: centerColor,
      fontSize: result.text.length <= 3 ? 46 : 28,
      fontWeight: "800"
    },
    bottomText: bottomLabel ? {
      text: bottomLabel,
      fill: "#ffffff",
      fontSize: 13,
      fontWeight: "700"
    } : undefined
  });
}

/**
 * Action class for the Deadline Counter.
 * Dynamically computes remaining or overdue duration and refreshes the LCD display via a 1-second ticker.
 */
@action({ UUID: "com.marcotello.productivity.deadline" })
export class DeadlineAction extends SingletonAction<DeadlineSettings> {
  private intervals = new Map<string, NodeJS.Timeout>();
  private instanceSettings = new Map<string, DeadlineSettings>();

  /**
   * Refreshes the LCD key image based on configured deadline settings.
   */
  public async updateDisplay(actionTarget: Action<DeadlineSettings>, settings: DeadlineSettings): Promise<void> {
    if (!actionTarget.isKey()) {
      return;
    }

    const title = settings.title || "DEADLINE";

    if (!settings.targetDateTime) {
      // Unconfigured placeholder state
      const svg = createKeySvg({
        backgroundColor: "#18181b",
        topText: { text: title, fill: "#94a3b8", fontSize: 18 },
        centerText: { text: "SET DATE", fill: "#f59e0b", fontSize: 20 },
        bottomText: { text: "IN PI", fill: "#71717a", fontSize: 14 }
      });
      await actionTarget.setImage(svg);
      return;
    }

    const targetDate = new Date(settings.targetDateTime);
    const result = formatDeadline(targetDate);
    const svg = renderDeadlineKey(title, result);

    await actionTarget.setImage(svg);
  }

  /**
   * Starts periodic 1-second ticker for a key instance.
   */
  public startTicker(actionId: string, actionTarget: Action<DeadlineSettings>, settings: DeadlineSettings): void {
    this.stopTicker(actionId);
    this.instanceSettings.set(actionId, settings);

    if (!settings.targetDateTime) {
      return;
    }

    const interval = setInterval(async () => {
      const current = this.instanceSettings.get(actionId);
      if (current) {
        await this.updateDisplay(actionTarget, current);
      }
    }, 1000);

    this.intervals.set(actionId, interval);
  }

  /**
   * Stops periodic ticker for a key instance.
   */
  public stopTicker(actionId: string): void {
    const existing = this.intervals.get(actionId);
    if (existing) {
      clearInterval(existing);
      this.intervals.delete(actionId);
    }
  }

  override async onWillAppear(ev: WillAppearEvent<DeadlineSettings>): Promise<void> {
    this.startTicker(ev.action.id, ev.action, ev.payload.settings);
    await this.updateDisplay(ev.action, ev.payload.settings);
  }

  override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<DeadlineSettings>): Promise<void> {
    this.startTicker(ev.action.id, ev.action, ev.payload.settings);
    await this.updateDisplay(ev.action, ev.payload.settings);
  }

  override async onWillDisappear(ev: WillDisappearEvent<DeadlineSettings>): Promise<void> {
    this.stopTicker(ev.action.id);
    this.instanceSettings.delete(ev.action.id);
  }
}
