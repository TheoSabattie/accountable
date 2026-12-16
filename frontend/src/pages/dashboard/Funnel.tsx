import { Panel } from '../../components/Panel';
import { formatMoney, formatPercent } from '../../lib/format';
import type { Dashboard } from '../../lib/types';
import { stageLabel, t } from '../../i18n';

const FILL: Record<string, string> = {
  new: '#06D6A0',
  qualified: '#FFC145',
  proposal: '#F78C6B',
  negotiation: '#118AB2',
  won: '#073B4C',
};
const LIGHT_TEXT = new Set(['negotiation', 'won']);

const WIDTH = 612;
const BAND = 36;
const GAP = 4;
const LEFT = 100;
const RIGHT = 60;

/** A centred funnel: each band as wide as the value that reached the stage (concern 15). */
export function Funnel({ data }: { data: Dashboard['funnel'] }) {
  const top = data[0]?.value_cents ?? 0;
  const won = data[data.length - 1];
  const space = WIDTH - LEFT - RIGHT;
  const centre = LEFT + space / 2;
  const widthOf = (value: number) => Math.max((space * value) / (top || 1), 70);
  const height = data.length * (BAND + GAP);

  return (
    <Panel title={t('dashboard.funnel')} sub={t('dashboard.funnelSub')}>
      {top === 0 ? (
        <div className="empty">
          <p>{t('dashboard.noFunnel')}</p>
        </div>
      ) : (
        <>
          <svg viewBox={`0 0 ${WIDTH} ${height}`} width="100%" role="img" aria-label={t('dashboard.funnelLabel')} className="funnel">
            {data.map((step, i) => {
              const y = i * (BAND + GAP) + 2;
              const w1 = widthOf(step.value_cents);
              const w2 = i + 1 < data.length ? widthOf(data[i + 1].value_cents) : w1 * 0.88;
              const points = [
                [centre - w1 / 2, y],
                [centre + w1 / 2, y],
                [centre + w2 / 2, y + BAND],
                [centre - w2 / 2, y + BAND],
              ]
                .map((p) => p.join(','))
                .join(' ');
              const last = i === data.length - 1;
              return (
                <g key={step.stage}>
                  <polygon points={points} fill={FILL[step.stage]} stroke={FILL[step.stage]} strokeWidth={4} strokeLinejoin="round" />
                  <text x={0} y={y + BAND / 2 + 5} className="funnel-stage">
                    {stageLabel(step.stage)}
                  </text>
                  <text x={centre} y={y + BAND / 2 + 4} textAnchor="middle" className="funnel-value" fill={LIGHT_TEXT.has(step.stage) ? '#fff' : '#073B4C'}>
                    {formatMoney(step.value_cents)}
                  </text>
                  <text x={WIDTH} y={y + BAND / 2 + 4} textAnchor="end" className={`funnel-share${last ? ' won' : ''}`}>
                    {step.share === null ? '' : formatPercent(step.share)}
                  </text>
                </g>
              );
            })}
          </svg>
          <p className="legend-row funnel-note">
            <span>
              <b className="mono">{formatPercent(won.share ?? 0)}</b> {t('dashboard.funnelWon')}
            </span>
          </p>
        </>
      )}
    </Panel>
  );
}
