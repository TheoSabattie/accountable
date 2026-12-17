import { boardSummary } from '../../lib/deals';
import { formatMoney, formatPercent } from '../../lib/format';
import type { Deal } from '../../lib/types';
import { stageLabel, t } from '../../i18n';

/** The open deals' figures above the board, and their value by stage. */
export function Summary({ deals, today }: { deals: Deal[]; today: string }) {
  const s = boardSummary(deals, today);
  return (
    <section className="panel pipeline-summary" aria-label={t('pipeline.openPipeline')}>
      <div className="figure">
        <span className="figure-label">{t('pipeline.openPipeline')}</span>
        <span className="figure-value mono" data-testid="board-value">
          {formatMoney(s.value)}
        </span>
      </div>
      <div className="figure">
        <span className="figure-label">{t('pipeline.expectedRevenue')}</span>
        <span className="figure-value mono" data-testid="board-expected">
          {formatMoney(s.expected)}
        </span>
      </div>
      <div className="figure">
        <span className="figure-label">{t('pipeline.openDeals')}</span>
        <span className="figure-value mono" data-testid="board-count">
          {s.count}
        </span>
      </div>
      <div className="figure">
        <span className="figure-label">{t('pipeline.late')}</span>
        <span
          className={`figure-value mono${s.late > 0 ? ' late-text' : ''}`}
          data-testid="board-late"
        >
          {s.late}
        </span>
      </div>
      <div className="share">
        <div className="share-label">
          <span>{t('pipeline.openValueByStage')}</span>
          <span className="mono">
            {t('pipeline.expectedShare', { share: formatPercent(s.expectedShare) })}
          </span>
        </div>
        <div className="stack" aria-hidden="true">
          {s.byStage
            .filter((x) => x.value > 0)
            .map((x) => (
              <div
                key={x.stage}
                className={`stack-part bg-${x.stage}`}
                style={{ flexGrow: x.value }}
              />
            ))}
        </div>
        <ul className="share-legend">
          {s.byStage.map((x) => (
            <li key={x.stage}>
              <i className={`swatch bg-${x.stage}`} aria-hidden="true" />
              {stageLabel(x.stage)} <b className="mono">{formatPercent(x.share)}</b>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
