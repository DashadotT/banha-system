import { useEffect, useRef } from 'react';

/** 60 minutes of inactivity before automatic session logout. */
export const IDLE_TIMEOUT_MS = 60 * 60 * 1000;

/** Shared localStorage key holding the epoch ms of the latest user interaction. */
export const LAST_ACTIVITY_KEY = 'banha:last-activity';

const ACTIVITY_THROTTLE_MS = 1000;

export function readLastActivity(): number | null {
  try {
    const raw = window.localStorage.getItem(LAST_ACTIVITY_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function writeLastActivity(timestamp = Date.now()): void {
  try {
    window.localStorage.setItem(LAST_ACTIVITY_KEY, String(timestamp));
  } catch {
    // ignore storage errors (e.g. private mode quota)
  }
}

export function clearLastActivity(): void {
  try {
    window.localStorage.removeItem(LAST_ACTIVITY_KEY);
  } catch {
    // ignore storage errors
  }
}

export function isIdleExpired(timeoutMs = IDLE_TIMEOUT_MS, now = Date.now()): boolean {
  const last = readLastActivity();
  return last !== null && now - last >= timeoutMs;
}

interface UseIdleTimeoutOptions {
  enabled: boolean;
  timeoutMs?: number;
  onTimeout: () => void;
}

/**
 * Tracks user interaction across browser tabs and invokes `onTimeout` after
 * `timeoutMs` (default 60 minutes) of continuous inactivity. Preserves the
 * last activity timestamp across page refreshes via `localStorage` and does
 * not reset on background Supabase token refreshes.
 */
export function useIdleTimeout({
  enabled,
  timeoutMs = IDLE_TIMEOUT_MS,
  onTimeout,
}: UseIdleTimeoutOptions): void {
  const onTimeoutRef = useRef(onTimeout);
  useEffect(() => {
    onTimeoutRef.current = onTimeout;
  }, [onTimeout]);

  useEffect(() => {
    if (!enabled) return;

    let timerId: ReturnType<typeof setTimeout> | null = null;
    let timedOut = false;
    let lastWriteAt = 0;

    const clearTimer = () => {
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
    };

    const triggerTimeout = () => {
      if (timedOut) return;
      timedOut = true;
      clearTimer();
      clearLastActivity();
      onTimeoutRef.current();
    };

    const scheduleCheck = () => {
      if (timedOut) return;
      clearTimer();

      const now = Date.now();
      const stored = readLastActivity();

      if (stored === null) {
        lastWriteAt = now;
        writeLastActivity(now);
        timerId = setTimeout(scheduleCheck, timeoutMs);
        return;
      }

      const elapsed = now - stored;
      if (elapsed >= timeoutMs) {
        triggerTimeout();
        return;
      }

      timerId = setTimeout(scheduleCheck, timeoutMs - elapsed);
    };

    const handleActivity = () => {
      if (timedOut) return;
      const now = Date.now();
      if (now - lastWriteAt < ACTIVITY_THROTTLE_MS) return;

      // If the session already exceeded the idle limit (e.g. while asleep),
      // force logout immediately rather than extending an expired session.
      if (isIdleExpired(timeoutMs, now)) {
        triggerTimeout();
        return;
      }

      lastWriteAt = now;
      writeLastActivity(now);
      clearTimer();
      timerId = setTimeout(scheduleCheck, timeoutMs);
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== LAST_ACTIVITY_KEY) return;
      if (event.newValue === null) {
        triggerTimeout();
        return;
      }
      const synced = Number(event.newValue);
      if (Number.isFinite(synced) && synced > 0) {
        lastWriteAt = Math.max(lastWriteAt, synced);
        scheduleCheck();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        scheduleCheck();
      }
    };

    scheduleCheck();

    const passive: AddEventListenerOptions = { passive: true };
    const scrollOptions: AddEventListenerOptions = { capture: true, passive: true };

    window.addEventListener('mousemove', handleActivity, passive);
    window.addEventListener('mousedown', handleActivity, passive);
    window.addEventListener('keydown', handleActivity);
    window.addEventListener('click', handleActivity, passive);
    window.addEventListener('touchstart', handleActivity, passive);
    window.addEventListener('scroll', handleActivity, scrollOptions);
    window.addEventListener('storage', handleStorage);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearTimer();
      window.removeEventListener('mousemove', handleActivity, passive);
      window.removeEventListener('mousedown', handleActivity, passive);
      window.removeEventListener('keydown', handleActivity);
      window.removeEventListener('click', handleActivity, passive);
      window.removeEventListener('touchstart', handleActivity, passive);
      window.removeEventListener('scroll', handleActivity, scrollOptions);
      window.removeEventListener('storage', handleStorage);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [enabled, timeoutMs]);
}
