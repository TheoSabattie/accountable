import { Cell, Funnel as FunnelShape, FunnelChart, LabelList, ResponsiveContainer } from 'recharts';
import { Panel } from '../../components/Panel';
import { formatMoney, formatPercent } from '../../lib/format';
import type { Dashboard, Stage } from '../../lib/types';
import { stageLabel, t } from '../../i18n';

/** Stages whose band is dark enough for light text. */
const LIGHT_TEXT = new Set<Stage>(['negotiation', 'won']);
/** A band narrower than this shows its value in ink, as it may spill out. */
const NARROW = 70;
const BAND = 40;
// Wide side margins keep the bands about half the panel wide, as in mockup D.
const MARGIN = { top: 2, right: 140, bottom: 2, left: 140 };

type Step = Dashboard['funnel'][number];

type LabelProps = {
  x?: number | string;
  y?: number | string;
  width?: number | string;
  height?: number | string;
  index?: number;
};

/**
 * The stage name at the left edge, the value in the band, the share at the
 * right edge. The band is centred, so its centre gives the chart's width.
 */
function StepLabel({
  x = 0,
  y = 0,
  width = 0,
  height = 0,
  index = 0,
  data,
}: LabelProps & { data: Step[] }) {
  const step = data[index];
  if (!step) return null;
  const [left, top, w, h] = [Number(x), Number(y), Number(width), Number(height)];
  const centre = left + w / 2;
  const right = 2 * centre - MARGIN.left + MARGIN.right;
  const middle = top + h / 2 + 4;
  const last = index === data.length - 1;
  const light = LIGHT_TEXT.has(step.stage) && w >= NARROW;
  return (
    <g>
      <text x={0} y={middle} className="funnel-stage">
        {stageLabel(step.stage)}
      </text>
      <text
        x={centre}
        y={middle}
        textAnchor="middle"
        className="funnel-value"
        fill={light ? 'var(--panel)' : 'var(--ink)'}
      >
        {formatMoney(step.value_cents)}
      </text>
      <text x={right} y={middle} textAnchor="end" className={`funnel-share${last ? ' won' : ''}`}>
        {step.share === null ? '' : formatPercent(step.share)}
      </text>
    </g>
  );
}

/** A centred funnel: each band as wide as the value that reached the stage (concern 15). */
export function Funnel({ data }: { data: Dashboard['funnel'] }) {
  const top = data[0]?.value_cents ?? 0;
  const won = data[data.length - 1];

  return (
    <Panel title={t('dashboard.funnel')} sub={t('dashboard.funnelSub')}>
      {top === 0 ? (
        <div className="empty">
          <p>{t('dashboard.noFunnel')}</p>
        </div>
      ) : (
        <>
          <div className="funnel" role="img" aria-label={t('dashboard.funnelLabel')}>
            <ResponsiveContainer
              width="100%"
              height={data.length * BAND + MARGIN.top + MARGIN.bottom}
            >
              <FunnelChart margin={MARGIN}>
                <FunnelShape
                  data={data}
                  dataKey="value_cents"
                  nameKey="stage"
                  lastShapeType="rectangle"
                  isAnimationActive={false}
                >
                  {data.map((step) => (
                    <Cell
                      key={step.stage}
                      fill={`var(--stage-${step.stage})`}
                      stroke="var(--panel)"
                      strokeWidth={2}
                    />
                  ))}
                  <LabelList
                    dataKey="value_cents"
                    content={(props) => <StepLabel {...(props as LabelProps)} data={data} />}
                  />
                </FunnelShape>
              </FunnelChart>
            </ResponsiveContainer>
          </div>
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
