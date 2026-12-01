import {
  action,
  Action,
  DidReceiveSettingsEvent,
  SingletonAction,
  WillAppearEvent
} from "@elgato/streamdeck";
import { createKeySvg } from "../utils/svg-utils";

export type ImportantDaySettings = {
  eventName?: string;
  targetDate?: string; // ISO calendar date string YYYY-MM-DD
};

/**
 * Action class for the Important Day Notifier.
 * Displays an event name and calendar day countdown configured via Property Inspector.
 */
@action({ UUID: "com.marcotello.productivity.important-day" })
export class ImportantDayAction extends SingletonAction<ImportantDaySettings> {
  /**
   * Refreshes the LCD key image based on configured settings.
   */
  public async updateDisplay(
    actionTarget: Action<ImportantDaySettings>,
    settings: ImportantDaySettings
  ): Promise<void> {
    if (!actionTarget.isKey()) {
      return;
    }

    const eventName = settings.eventName?.trim() || "EVENT";

    if (!settings.targetDate) {
      const svg = createKeySvg({
        backgroundColor: "#18181b",
        topText: { text: eventName, fill: "#94a3b8", fontSize: 16, fontWeight: "600" },
        centerText: { text: "SET DATE", fill: "#f59e0b", fontSize: 20, fontWeight: "700" },
        bottomText: { text: "IN PI", fill: "#71717a", fontSize: 14 }
      });
      await actionTarget.setImage(svg);
      return;
    }

    const svg = createKeySvg({
      backgroundColor: "#111827",
      topText: { text: eventName, fill: "#94a3b8", fontSize: 16, fontWeight: "600" },
      centerText: { text: settings.targetDate, fill: "#ffffff", fontSize: 20, fontWeight: "700" }
    });
    await actionTarget.setImage(svg);
  }

  override async onWillAppear(ev: WillAppearEvent<ImportantDaySettings>): Promise<void> {
    await this.updateDisplay(ev.action, ev.payload.settings ?? {});
  }

  override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<ImportantDaySettings>): Promise<void> {
    await this.updateDisplay(ev.action, ev.payload.settings ?? {});
  }
}
