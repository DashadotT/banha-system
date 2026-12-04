import { Scale, Sigma } from 'lucide-react';
import { Card, CardHeader } from '../common/Card';
import { useEffectSize } from '../../context/EffectSizeContext';
import { EFFECT_SIZE_META, type EffectSizeType } from '../../utils/effectSize';

const OPTIONS: { value: EffectSizeType; icon: typeof Sigma; description: string }[] = [
  {
    value: 'cohens_d',
    icon: Sigma,
    description:
      'Standardized mean difference using the pooled standard deviation ((mean₁ − mean₂) ÷ SD pooled). Best suited for larger samples.',
  },
  {
    value: 'hedges_g',
    icon: Scale,
    description:
      'Small-sample bias-corrected standardized mean difference (Cohen’s d × correction factor J). Recommended when sample sizes are small.',
  },
];

/** Chooses which effect size metric Welch's T-Test reports. */
export function EffectSizeSetting() {
  const { effectSize, setEffectSize } = useEffectSize();

  return (
    <Card>
      <CardHeader
        title="Welch's T-Test Effect Size"
        subtitle="Choose which standardized effect size metric is reported for Welch's T-Test"
      />
      <div role="radiogroup" aria-label="Effect size metric for Welch's t-test" className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {OPTIONS.map(({ value, icon: Icon, description }) => {
          const selected = effectSize === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setEffectSize(value)}
              className={`flex items-start gap-3 rounded-lg border p-4 text-left transition-colors ${
                selected ? 'border-primary bg-primary-50/60 ring-1 ring-primary' : 'border-border bg-white hover:bg-surface'
              }`}
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${
                  selected ? 'bg-primary text-white' : 'bg-surface text-slate-500'
                }`}
              >
                <Icon size={16} />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-primary">{EFFECT_SIZE_META[value].label}</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-slate-500">{description}</span>
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-slate-500">
        Applies to <strong>Welch&apos;s T-Test</strong> and the <strong>Report</strong> in{' '}
        <strong>Statistical Analysis</strong>. The choice is saved in this browser.
      </p>
    </Card>
  );
}
