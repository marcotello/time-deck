import {
  action,
  Action,
  DidReceiveSettingsEvent,
  SingletonAction,
  WillAppearEvent,
  WillDisappearEvent
} from "@elgato/streamdeck";
import { getIsoWeekNumber, getMsUntilNextMidnight } from "../utils/date-utils";
import { createKeySvg } from "../utils/svg-utils";

export const DEFAULT_WEEK_BG_COLOR = "#18181b";
export const DEFAULT_WEEK_TEXT_COLOR = "#ffffff";

const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;
const MAX_REFRESH_CHECK_INTERVAL_MS = 60_000;

export type WeekNumberSettings = {
  backgroundColor?: string;
  textColor?: string;
};

/**
 * Validates a hex color string and returns a safe fallback if missing or malformed.
 */
export function resolveColor(color: string | undefined, fallback: string): string {
  if (color && HEX_COLOR_REGEX.test(color.trim())) {
    return color.trim();
  }
  return fallback;
}

/**
 * Generates the SVG key image for the Week Number action.
 */
export function renderWeekNumberKey(weekNumber: number, settings: WeekNumberSettings = {}): string {
  const backgroundColor = resolveColor(settings.backgroundColor, DEFAULT_WEEK_BG_COLOR);
  const textColor = resolveColor(settings.textColor, DEFAULT_WEEK_TEXT_COLOR);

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
 * Renders the current ISO 8601 week number with user-customized colors and auto-refreshes at midnight.
 */
@action({ UUID: "com.marcotello.productivity.week-number" })
export class WeekNumberAction extends SingletonAction<WeekNumberSettings> {
  private timers = new Map<string, NodeJS.Timeout>();
  private instanceSettings = new Map<string, WeekNumberSettings>();
  private lastRenderedWeek = new Map<string, number>();

  /**
   * Refreshes the LCD key image if forced or if the ISO week number has changed.
   */
  public async updateDisplay(
    actionTarget: Action<WeekNumberSettings>,
    settings: WeekNumberSettings,
    force: boolean = true,
    now: Date = new Date()
  ): Promise<boolean> {
    if (!actionTarget.isKey()) {
      return false;
    }

    const currentWeek = getIsoWeekNumber(now);
    const previousWeek = this.lastRenderedWeek.get(actionTarget.id);

    if (!force && previousWeek === currentWeek) {
      return false;
    }

    const svg = renderWeekNumberKey(currentWeek, settings);
    await actionTarget.setImage(svg);
    this.lastRenderedWeek.set(actionTarget.id, currentWeek);
    return true;
  }

  /**
   * Schedules the next midnight rollover check, capped at 60s for sleep/wake resilience.
   */
  public scheduleRefresh(actionId: string, actionTarget: Action<WeekNumberSettings>): void {
    this.stopRefresh(actionId);

    const msUntilMidnight = getMsUntilNextMidnight();
    const delayMs = Math.min(msUntilMidnight + 100, MAX_REFRESH_CHECK_INTERVAL_MS);

    const timer = setTimeout(async () => {
      const settings = this.instanceSettings.get(actionId);
      if (!settings) {
        return;
      }

      await this.updateDisplay(actionTarget, settings, false);
      this.scheduleRefresh(actionId, actionTarget);
    }, delayMs);

    this.timers.set(actionId, timer);
  }

  /**
   * Cancels any scheduled refresh timer for an action instance.
   */
  public stopRefresh(actionId: string): void {
    const existing = this.timers.get(actionId);
    if (existing) {
      clearTimeout(existing);
      this.timers.delete(actionId);
    }
  }

  override async onWillAppear(ev: WillAppearEvent<WeekNumberSettings>): Promise<void> {
    const settings = ev.payload.settings ?? {};
    this.instanceSettings.set(ev.action.id, settings);
    await this.updateDisplay(ev.action, settings, true);
    this.scheduleRefresh(ev.action.id, ev.action);
  }

  override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<WeekNumberSettings>): Promise<void> {
    const settings = ev.payload.settings ?? {};
    this.instanceSettings.set(ev.action.id, settings);
    await this.updateDisplay(ev.action, settings, true);
    this.scheduleRefresh(ev.action.id, ev.action);
  }

  override async onWillDisappear(ev: WillDisappearEvent<WeekNumberSettings>): Promise<void> {
    this.stopRefresh(ev.action.id);
    this.instanceSettings.delete(ev.action.id);
    this.lastRenderedWeek.delete(ev.action.id);
  }
}
