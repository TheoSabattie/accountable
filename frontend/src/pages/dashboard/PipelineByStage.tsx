import { Link } from 'react-router';
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from 'recharts';
import { Panel } from '../../components/Panel';
import { formatMoneyShort } from '../../lib/format';
import type { Dashboard, Stage } from '../../lib/types';
import { stageLabel, t, tn } from '../../i18n';

const COLOR: Record<string, string> = {
  new: '#06D6A0',
  qualified: '#FFC145',
  proposal: '#F78C6B',
  negotiation: '#118AB2',
};
const TEXT: Record<string, string> = {
  new: '#037A5C',
  qualified: '#8A6100',
  proposal: '#A8442A',
  negotiation: '#FFFFFF',
};
const INK = '#073B4C';
const MUTED = 'rgba(7,59,76,.62)';

type Column = Dashboard['stages'][number];

function StageTick({
  x,
  y,
  payload,
  data,
}: {
  x?: number | string;
  y?: number | string;
  payload?: { value: Stage };
  data: Column[];
}) {
  const column = data.find((d) => d.stage === payload?.value);
  if (!column) return null;
  return (
    <g transform={`translate(${x},${y})`}>
      <text dy={16} textAnchor="middle" fill={INK} fontSize={12.5} fontWeight={500}>
        {stageLabel(column.stage)}
      </text>
      <text dy={32} textAnchor="middle" fill={MUTED} fontSize={11} fontFamily="var(--font-mono)">
        {tn('deals.count', column.count)}
      </text>
    </g>
  );
}

/** One column: the total value in a light tint, the expected revenue solid at the bottom. */
function StageBar(props: {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  payload?: Column;
}) {
  const { x = 0, y = 0, width = 0, height = 0, payload } = props;
  if (!payload || height <= 0) return null;
  const color = COLOR[payload.stage];
  const solid = payload.value_cents ? (height * payload.expected_cents) / payload.value_cents : 0;
  const inside = solid >= 22;
  return (
    <g>
      <rect x={x} y={y} width={width} height={height} rx={8} fill={color} fillOpacity={0.24} />
      <path d={`M${x},${y + height - solid} h${width} v${solid} h${-width} z`} fill={color} />
      <text
        x={x + width / 2}
        y={inside ? y + height - solid + 15 : y + height - solid - 6}
        textAnchor="middle"
        fontSize={10.5}
        fontWeight={600}
        fontFamily="var(--font-mono)"
        fill={
          inside
            ? TEXT[payload.stage]
            : TEXT[payload.stage] === '#FFFFFF'
              ? '#0B6F90'
              : TEXT[payload.stage]
        }
      >
        {formatMoneyShort(payload.expected_cents)}
      </text>
    </g>
  );
}

/** The open pipeline by stage (spec §6.2): the dashboard's bar chart. */
export function PipelineByStage({ data }: { data: Column[] }) {
  const empty = data.every((d) => d.count === 0);
  return (
    <Panel
      title={t('dashboard.pipelineByStage')}
      sub={t('dashboard.openDealsSub')}
      action={<Link to="/pipeline">{t('dashboard.openBoard')}</Link>}
    >
      {empty ? (
        <div className="empty">
          <p>{t('dashboard.noOpenDeals')}</p>
        </div>
      ) : (
        <>
          <div className="stage-chart" role="img" aria-label={t('dashboard.stagesLabel')}>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart
                data={data}
                margin={{ top: 24, right: 10, bottom: 0, left: 10 }}
                barCategoryGap="25%"
              >
                <CartesianGrid vertical={false} stroke="#CDD8DB" strokeDasharray="2 4" />
                <XAxis
                  dataKey="stage"
                  tickLine={false}
                  axisLine={{ stroke: '#CDD8DB' }}
                  height={44}
                  interval={0}
                  tick={(props) => <StageTick {...props} data={data} />}
                />
                <YAxis hide domain={[0, 'dataMax']} />
                <Bar
                  dataKey="value_cents"
                  maxBarSize={72}
                  isAnimationActive={false}
                  shape={(props: object) => <StageBar {...props} />}
                >
                  <LabelList
                    dataKey="value_cents"
                    position="top"
                    formatter={(v) => formatMoneyShort(Number(v))}
                    style={{
                      fill: INK,
                      fontSize: 12,
                      fontWeight: 600,
                      fontFamily: 'var(--font-mono)',
                    }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="legend-row">
            <span>
              <i className="swatch" style={{ background: 'var(--ink)' }} />
              {t('dashboard.legendSolid')}
            </span>
            <span>
              <i className="swatch" style={{ background: 'rgba(7,59,76,.18)' }} />
              {t('dashboard.legendLight')}
            </span>
          </div>
        </>
      )}
    </Panel>
  );
}
