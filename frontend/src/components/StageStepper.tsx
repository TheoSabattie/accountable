import { Check } from 'lucide-react';
import { useMoveDeal } from '../lib/api';
import { closedDealToasts } from '../forms/FormsProvider';
import { useToast } from './Toast';
import { OPEN_STAGES, type Deal, type Stage } from '../lib/types';
import { stageLabel, t } from '../i18n';

/** New → Negotiation as steps, Won and Lost as end states. Clicking one moves the deal (R2). */
export function StageStepper({ deal }: { deal: Deal }) {
  const move = useMoveDeal();
  const toast = useToast();
  const currentIndex = OPEN_STAGES.indexOf(deal.stage);

  const moveTo = (stage: Stage) => {
    if (stage === deal.stage || move.isPending) return;
    move.mutate(
      { id: deal.id, stage, index: 0 },
      {
        onSuccess: (result) => {
          const moved = result.deals.find((d) => d.id === deal.id);
          if (moved && (stage === 'won' || stage === 'lost')) {
            closedDealToasts({ ...moved, new_customer: result.new_customer }).forEach((m) =>
              toast(m),
            );
          }
        },
        onError: () => toast(t('pipeline.moveFailed', { name: deal.name }), 'error'),
      },
    );
  };

  const button = (stage: Stage, className: string, index?: number) => {
    const current = stage === deal.stage;
    const passed = index !== undefined && currentIndex > index;
    return (
      <button
        key={stage}
        type="button"
        className={`${className} stage-${stage}${current ? ' current' : ''}${passed ? ' passed' : ''}`}
        aria-pressed={current}
        aria-label={
          current
            ? t('deals.currentStage', { stage: stageLabel(stage) })
            : t('deals.moveTo', { stage: stageLabel(stage) })
        }
        onClick={() => moveTo(stage)}
      >
        {passed && <Check aria-hidden="true" />}
        {stageLabel(stage)}
      </button>
    );
  };

  return (
    <div className="stepper" role="group" aria-label={t('deals.stagesLabel')}>
      <div className="stepper-steps">{OPEN_STAGES.map((stage, i) => button(stage, 'step', i))}</div>
      <span className="stepper-or">{t('deals.endStates')}</span>
      <div className="stepper-ends">
        {button('won', 'end')}
        {button('lost', 'end')}
      </div>
    </div>
  );
}
