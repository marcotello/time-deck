import {
  action,
  DidReceiveSettingsEvent,
  SingletonAction,
  WillAppearEvent
} from "@elgato/streamdeck";
import { formatDeadline } from "../utils/date-utils";
import { createKeySvg } from "../utils/svg-utils";

export type DeadlineSettings = {
  title?: string;
  initialDateTime?: string;
  targetDateTime?: string;
};

/**
 * Action class for the Deadline Counter.
 */
@action({ UUID: "com.marcotello.productivity.deadline" })
export class DeadlineAction extends SingletonAction<DeadlineSettings> {
  /**
   * Refreshes the LCD key image based on configured deadline settings.
   */
  public async updateDisplay(action: WillAppearEvent<DeadlineSettings>["action"], settings: DeadlineSettings): Promise<void> {
    if (!action.isKey()) {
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
      await action.setImage(svg);
      return;
    }

    const targetDate = new Date(settings.targetDateTime);
    const result = formatDeadline(targetDate);

    let backgroundColor = "#111827";
    let centerColor = "#ffffff";

    if (result.isZero) {
      backgroundColor = "#0284c7"; // Solid blue highlight when reached
    } else if (result.isPast) {
      backgroundColor = "#dc2626"; // Solid red when overdue
    }

    const svg = createKeySvg({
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
      }
    });

    await action.setImage(svg);
  }

  override async onWillAppear(ev: WillAppearEvent<DeadlineSettings>): Promise<void> {
    await this.updateDisplay(ev.action, ev.payload.settings);
  }

  override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<DeadlineSettings>): Promise<void> {
    await this.updateDisplay(ev.action, ev.payload.settings);
  }
}
