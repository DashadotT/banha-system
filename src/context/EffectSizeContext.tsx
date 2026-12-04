import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  DEFAULT_EFFECT_SIZE,
  EFFECT_SIZE_META,
  isEffectSizeType,
  type EffectSizeMeta,
  type EffectSizeType,
} from '../utils/effectSize';

const STORAGE_KEY = 'banha:effect-size';

function readStoredEffectSize(): EffectSizeType {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return isEffectSizeType(stored) ? stored : DEFAULT_EFFECT_SIZE;
  } catch {
    return DEFAULT_EFFECT_SIZE;
  }
}

interface EffectSizeContextValue {
  effectSize: EffectSizeType;
  meta: EffectSizeMeta;
  setEffectSize: (next: EffectSizeType) => void;
}

const EffectSizeContext = createContext<EffectSizeContextValue | undefined>(undefined);

/**
 * Holds the Welch's t-test effect size preference (Cohen's d or Hedges' g)
 * chosen in System Settings and remembered in this browser.
 */
export function EffectSizeProvider({ children }: { children: ReactNode }) {
  const [effectSize, setEffectSizeState] = useState<EffectSizeType>(readStoredEffectSize);

  const setEffectSize = useCallback((next: EffectSizeType) => {
    setEffectSizeState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // storage unavailable — the choice then only lasts for this page load
    }
  }, []);

  const value = useMemo<EffectSizeContextValue>(
    () => ({ effectSize, meta: EFFECT_SIZE_META[effectSize], setEffectSize }),
    [effectSize, setEffectSize]
  );

  return <EffectSizeContext.Provider value={value}>{children}</EffectSizeContext.Provider>;
}

export function useEffectSize(): EffectSizeContextValue {
  const ctx = useContext(EffectSizeContext);
  if (!ctx) throw new Error('useEffectSize must be used within an EffectSizeProvider');
  return ctx;
}
