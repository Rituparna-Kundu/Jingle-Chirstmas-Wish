import { Check } from 'lucide-react';

export type FlowStepKey = 'decorate' | 'wish' | 'photo' | 'share';

const STEPS: Array<{ key: FlowStepKey; label: string }> = [
  { key: 'decorate', label: 'Decorate' },
  { key: 'wish', label: 'Write wish' },
  { key: 'photo', label: 'Photo (opt.)' },
  { key: 'share', label: 'Share' },
];

interface StepProgressProps {
  current: FlowStepKey;
}

export function StepProgress({ current }: StepProgressProps) {
  const currentIndex = STEPS.findIndex((s) => s.key === current);

  return (
    <nav className="step-progress" aria-label="Gift creation steps">
      <ol className="step-progress__list">
        {STEPS.map((step, index) => {
          const isCompleted = index < currentIndex;
          const isActive = index === currentIndex;
          return (
            <li
              key={step.key}
              className={`step-progress__item ${isActive ? 'step-progress__item--active' : ''} ${
                isCompleted ? 'step-progress__item--done' : ''
              }`}
              aria-current={isActive ? 'step' : undefined}
            >
              <span className="step-progress__dot" aria-hidden="true">
                {isCompleted ? <Check size={10} strokeWidth={3} /> : index + 1}
              </span>
              <span className="step-progress__label">{step.label}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
