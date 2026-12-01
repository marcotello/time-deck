import {
  action,
  Action,
  DidReceiveSettingsEvent,
  SingletonAction,
  WillAppearEvent
} from "@elgato/streamdeck";
import { getIsoWeekNumber } from "../utils/date-utils";
import { createKeySvg } from "../utils/svg-utils";

export type WeekNumberSettings = {
  backgroundColor?: string;
  textColor?: string;
};

/**
 * Generates the SVG key image for the Week Number action.
 */
export function renderWeekNumberKey(weekNumber: number, settings: WeekNumberSettings = {}): string {
  const backgroundColor = settings.backgroundColor || "#18181b";
  const textColor = settings.textColor || "#ffffff";

  return createKeySvg({
    backgroundColor,
    topText: {
      text: "WEEK",
      fill: textColor,
      fontSize: 16,
      fontWeight: "600",
      y: 36
    },
    centerText: {
      text: String(weekNumber),
      fill: textColor,
      fontSize: 54,
      fontWeight: "800",
      y: 86
    }
  });
}

/**
 * Action class for the Week Number display.
 * Renders the current ISO 8601 week number with user-customized colors.
 */
@action({ UUID: "com.marcotello.productivity.week-number" })
export class WeekNumberAction extends SingletonAction<WeekNumberSettings> {
  /**
   * Refreshes the LCD key image.
   */
  public async updateDisplay(actionTarget: Action<WeekNumberSettings>, settings: WeekNumberSettings): Promise<void> {
    if (!actionTarget.isKey()) {
      return;
    }

    const currentWeek = getIsoWeekNumber();
    const svg = renderWeekNumberKey(currentWeek, settings);
    await actionTarget.setImage(svg);
  }

  override async onWillAppear(ev: WillAppearEvent<WeekNumberSettings>): Promise<void> {
    await this.updateDisplay(ev.action, ev.payload.settings);
  }

  override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<WeekNumberSettings>): Promise<void> {
    await this.updateDisplay(ev.action, ev.payload.settings);
  }
}
