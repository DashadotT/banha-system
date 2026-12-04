/**
 * Effect size metric reported for Welch's independent-samples t-test:
 *  cohens_d – Cohen's d (standardized mean difference using pooled SD)
 *  hedges_g – Hedges' g (small-sample bias-corrected standardized mean difference)
 */
export type EffectSizeType = 'cohens_d' | 'hedges_g';

export const DEFAULT_EFFECT_SIZE: EffectSizeType = 'cohens_d';

export interface EffectSizeMeta {
  /** Full name shown in settings, stat labels, and explainers. */
  label: string;
  /** Short symbol ('d' or 'g'). */
  short: string;
}

export const EFFECT_SIZE_META: Record<EffectSizeType, EffectSizeMeta> = {
  cohens_d: { label: "Cohen's d", short: 'd' },
  hedges_g: { label: "Hedges' g", short: 'g' },
};

export function isEffectSizeType(value: unknown): value is EffectSizeType {
  return value === 'cohens_d' || value === 'hedges_g';
}
