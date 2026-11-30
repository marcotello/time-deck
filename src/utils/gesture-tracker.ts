export interface GestureCallbacks {
  onSingleTap: () => void | Promise<void>;
  onDoubleTap: () => void | Promise<void>;
  onLongPress: () => void | Promise<void>;
}

export interface GestureTrackerOptions {
  doubleTapThresholdMs?: number; // default 280ms
  longPressThresholdMs?: number; // default 1500ms
}

/**
 * Tracks physical button press durations and intervals to differentiate
 * between single tap, double tap, and long press gestures.
 */
export class GestureTracker {
  private readonly callbacks: GestureCallbacks;
  private readonly doubleTapThresholdMs: number;
  private readonly longPressThresholdMs: number;

  private longPressTimeout: ReturnType<typeof setTimeout> | null = null;
  private singleTapTimeout: ReturnType<typeof setTimeout> | null = null;

  private isLongPressTriggered = false;
  private isAwaitingSecondTap = false;

  constructor(callbacks: GestureCallbacks, options: GestureTrackerOptions = {}) {
    this.callbacks = callbacks;
    this.doubleTapThresholdMs = options.doubleTapThresholdMs ?? 280;
    this.longPressThresholdMs = options.longPressThresholdMs ?? 1500;
  }

  /**
   * Invoked when the key is pressed down.
   */
  public handleKeyDown(): void {
    this.isLongPressTriggered = false;

    // If we were waiting to see if a single tap becomes a double tap, a second press has arrived!
    if (this.singleTapTimeout !== null) {
      clearTimeout(this.singleTapTimeout);
      this.singleTapTimeout = null;
      this.isAwaitingSecondTap = true;
    }

    // Schedule long press trigger at 1.5s
    this.longPressTimeout = setTimeout(async () => {
      this.isLongPressTriggered = true;
      this.isAwaitingSecondTap = false;
      await this.callbacks.onLongPress();
    }, this.longPressThresholdMs);
  }

  /**
   * Invoked when the key is released.
   */
  public handleKeyUp(): void {
    if (this.longPressTimeout !== null) {
      clearTimeout(this.longPressTimeout);
      this.longPressTimeout = null;
    }

    // If long press already fired while key was held down, ignore release
    if (this.isLongPressTriggered) {
      this.isLongPressTriggered = false;
      return;
    }

    // If this release was the second tap of a double tap sequence
    if (this.isAwaitingSecondTap) {
      this.isAwaitingSecondTap = false;
      void this.callbacks.onDoubleTap();
      return;
    }

    // First tap release: wait for doubleTapThreshold to confirm single tap
    this.singleTapTimeout = setTimeout(async () => {
      this.singleTapTimeout = null;
      await this.callbacks.onSingleTap();
    }, this.doubleTapThresholdMs);
  }

  /**
   * Cancels all pending timers and resets state.
   */
  public cancel(): void {
    if (this.longPressTimeout !== null) {
      clearTimeout(this.longPressTimeout);
      this.longPressTimeout = null;
    }
    if (this.singleTapTimeout !== null) {
      clearTimeout(this.singleTapTimeout);
      this.singleTapTimeout = null;
    }
    this.isLongPressTriggered = false;
    this.isAwaitingSecondTap = false;
  }
}
