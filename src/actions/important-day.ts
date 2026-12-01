import {
  action,
  Action,
  DidReceiveSettingsEvent,
  SingletonAction,
  WillAppearEvent,
  WillDisappearEvent
} from "@elgato/streamdeck";
import {
  getDaysDifference,
  getLocalDateKey,
  getMsUntilNextMidnight,
  parseCalendarDate
} from "../utils/date-utils";
import { createKeySvg } from "../utils/svg-utils";

export const IMPORTANT_DAY_DEFAULT_BG = "#111827";
export const IMPORTANT_DAY_CELEBRATION_BG = "#d97706";
export const IMPORTANT_DAY_PASSED_BG = "#27272a";

const MAX_EVENT_NAME_LENGTH = 14;
const MAX_REFRESH_CHECK_INTERVAL_MS = 60_000;

export type ImportantDaySettings = {
  eventName?: string;
  targetDate?: string; // ISO calendar date string YYYY-MM-DD
};

/**
 * Truncates long event names cleanly so they fit within the 144px key width.
 */
export function formatEventLabel(name: string | undefined): string {
  const trimmed = name?.trim();
  if (!trimmed) {
    return "EVENT";
  }
  if (trimmed.length <= MAX_EVENT_NAME_LENGTH) {
    return trimmed;
  }
  return `${trimmed.slice(0, MAX_EVENT_NAME_LENGTH - 1)}…`;
}

/**
 * Generates the SVG key image for the Important Day Notifier based on calendar days remaining.
 */
export function renderImportantDayKey(eventName: string | undefined, daysRemaining: number): string {
  const label = formatEventLabel(eventName);
  const labelFontSize = label.length > 10 ? 13 : 16;

  // Target day arrival: celebratory highlight state
  if (daysRemaining === 0) {
    return createKeySvg({
      backgroundColor: IMPORTANT_DAY_CELEBRATION_BG,
      topText: {
        text: label,
        fill: "#ffffff",
        fontSize: labelFontSize,
        fontWeight: "700",
        y: 34
      },
      centerText: {
        text: "TODAY!",
        fill: "#ffffff",
        fontSize: 30,
        fontWeight: "800",
        y: 76
      },
      bottomText: {
        text: "★ ★ ★",
        fill: "#fef08a",
        fontSize: 16,
        fontWeight: "700",
        y: 116
      }
    });
  }

  // Upcoming event countdown
  if (daysRemaining > 0) {
    const countdownText = daysRemaining === 1 ? "1 day" : `${daysRemaining} days`;
    const centerFontSize = countdownText.length > 7 ? 24 : 28;

    return createKeySvg({
      backgroundColor: IMPORTANT_DAY_DEFAULT_BG,
      topText: {
        text: label,
        fill: "#94a3b8",
        fontSize: labelFontSize,
        fontWeight: "600",
        y: 36
      },
      centerText: {
        text: countdownText,
        fill: "#ffffff",
        fontSize: centerFontSize,
        fontWeight: "800",
        y: 84
      }
    });
  }

  // Past event
  const daysPassed = Math.abs(daysRemaining);
  const passedText = daysPassed === 1 ? "1 day ago" : `${daysPassed}d ago`;

  return createKeySvg({
    backgroundColor: IMPORTANT_DAY_PASSED_BG,
    topText: {
      text: label,
      fill: "#a1a1aa",
      fontSize: labelFontSize,
      fontWeight: "600",
      y: 34
    },
    centerText: {
      text: passedText,
      fill: "#d4d4d8",
      fontSize: passedText.length > 7 ? 22 : 26,
      fontWeight: "700",
      y: 76
    },
    bottomText: {
      text: "PASSED",
      fill: "#71717a",
      fontSize: 13,
      fontWeight: "700",
      y: 116
    }
  });
}

/**
 * Action class for the Important Day Notifier.
 * Displays an event name and calendar day countdown with a target-day highlight and daily midnight rollover.
 */
@action({ UUID: "com.marcotello.productivity.important-day" })
export class ImportantDayAction extends SingletonAction<ImportantDaySettings> {
  private timers = new Map<string, NodeJS.Timeout>();
  private instanceSettings = new Map<string, ImportantDaySettings>();
  private lastRenderedDay = new Map<string, string>();

  /**
   * Refreshes the LCD key image if forced or if the local calendar day has rolled over.
   */
  public async updateDisplay(
    actionTarget: Action<ImportantDaySettings>,
    settings: ImportantDaySettings,
    force: boolean = true,
    now: Date = new Date()
  ): Promise<boolean> {
    if (!actionTarget.isKey()) {
      return false;
    }

    const todayKey = getLocalDateKey(now);
    const previousDay = this.lastRenderedDay.get(actionTarget.id);

    if (!force && previousDay === todayKey) {
      return false;
    }

    const parsedDate = parseCalendarDate(settings.targetDate);
    if (!parsedDate) {
      const label = formatEventLabel(settings.eventName);
      const svg = createKeySvg({
        backgroundColor: "#18181b",
        topText: { text: label, fill: "#94a3b8", fontSize: 16, fontWeight: "600" },
        centerText: { text: "SET DATE", fill: "#f59e0b", fontSize: 20, fontWeight: "700" },
        bottomText: { text: "IN PI", fill: "#71717a", fontSize: 14 }
      });
      await actionTarget.setImage(svg);
      this.lastRenderedDay.set(actionTarget.id, todayKey);
      return true;
    }

    const daysRemaining = getDaysDifference(parsedDate, now);
    const svg = renderImportantDayKey(settings.eventName, daysRemaining);
    await actionTarget.setImage(svg);
    this.lastRenderedDay.set(actionTarget.id, todayKey);
    return true;
  }

  /**
   * Schedules the next midnight rollover check, capped at 60s for sleep/wake resilience.
   */
  public scheduleRefresh(actionId: string, actionTarget: Action<ImportantDaySettings>): void {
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

  override async onWillAppear(ev: WillAppearEvent<ImportantDaySettings>): Promise<void> {
    const settings = ev.payload.settings ?? {};
    this.instanceSettings.set(ev.action.id, settings);
    await this.updateDisplay(ev.action, settings, true);
    this.scheduleRefresh(ev.action.id, ev.action);
  }

  override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<ImportantDaySettings>): Promise<void> {
    const settings = ev.payload.settings ?? {};
    this.instanceSettings.set(ev.action.id, settings);
    await this.updateDisplay(ev.action, settings, true);
    this.scheduleRefresh(ev.action.id, ev.action);
  }

  override async onWillDisappear(ev: WillDisappearEvent<ImportantDaySettings>): Promise<void> {
    this.stopRefresh(ev.action.id);
    this.instanceSettings.delete(ev.action.id);
    this.lastRenderedDay.delete(ev.action.id);
  }
}
