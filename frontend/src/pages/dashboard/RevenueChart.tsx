import { useId } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts';
import { formatMoney, formatMoneyShort, formatMonth, monthShort } from '../../lib/format';
import type { Dashboard } from '../../lib/types';
import { t, tn } from '../../i18n';

type Point = Dashboard['months'][number] & { label: string; current: boolean };

const SEA_GREEN = 'var(--sea-green)';
const INK = 'var(--ink)';
const MUTED = 'var(--axis-text)';
const GRID = 'var(--grid)';
// The dots' rings and centres cut out of the line in the panel's color.
const PANEL = 'var(--panel)';

/** Month names on the axis, with the year under the first month and under January. */
function MonthTick({
  x,
  y,
  payload,
  index,
  points,
}: {
  x?: number | string;
  y?: number | string;
  payload?: { value: string };
  index?: number;
  points: Point[];
}) {
  const point = points.find((p) => p.month === payload?.value);
  if (!point) return null;
  const showYear = index === 0 || point.month.endsWith('-01');
  return (
    <g transform={`translate(${x},${y})`}>
      <text
        dy={14}
        textAnchor="middle"
        className="tick-month"
        fill={point.current ? INK : MUTED}
        fontWeight={point.current ? 600 : 400}
      >
        {point.label}
      </text>
      {showYear && (
        <text dy={28} textAnchor="middle" className="tick-year" fill={MUTED}>
          {point.month.slice(0, 4)}
        </text>
      )}
    </g>
  );
}

function ChartTooltip({ active, payload }: Partial<TooltipContentProps<number, string>>) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload as Point;
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-month mono">
        {formatMonth(point.month)}
        {point.current && ` · ${t('dashboard.soFar')}`}
      </div>
      <div className="chart-tooltip-row">
        <span className="chart-tooltip-value mono">{formatMoney(point.won_cents)}</span>
        <span className="chart-tooltip-count mono">{tn('n.deals', point.won_count)}</span>
      </div>
    </div>
  );
}

function Dot({ cx, cy, payload }: { cx?: number; cy?: number; payload?: Point }) {
  if (cx === undefined || cy === undefined) return null;
  if (payload?.current) {
    return (
      <g>
        <circle cx={cx} cy={cy} r={10} fill={SEA_GREEN} fillOpacity={0.2} />
        <circle cx={cx} cy={cy} r={5.5} fill={SEA_GREEN} stroke={PANEL} strokeWidth={2} />
      </g>
    );
  }
  return <circle cx={cx} cy={cy} r={4} fill={PANEL} stroke={SEA_GREEN} strokeWidth={2.5} />;
}

export function RevenueChart({
  months,
  total,
  count,
}: {
  months: Dashboard['months'];
  total: number;
  count: number;
}) {
  const gradientId = useId().replace(/:/g, '');
  const points: Point[] = months.map((m, i) => ({
    ...m,
    label: monthShort(m.month),
    current: i === months.length - 1,
  }));
  const empty = count === 0;

  return (
    <div className="hero-right">
      <div className="panel-head">
        <h2>{t('dashboard.revenueWon')}</h2>
        <span className="sub">
          {t('dashboard.revenueWonSub', {
            from: formatMonth(months[0].month),
            to: formatMonth(months[months.length - 1].month),
          })}
        </span>
        <div className="grow" />
        <span className="chart-total">
          <b className="mono">{formatMoney(total)}</b> {tn('dashboard.revenueTotal', count)}
        </span>
      </div>
      {empty ? (
        <div className="empty chart-empty">
          <p>{t('dashboard.noWins')}</p>
        </div>
      ) : (
        <div className="revenue-chart" role="img" aria-label={t('dashboard.chartLabel')}>
          <ResponsiveContainer width="100%" height={380}>
            <AreaChart data={points} margin={{ top: 16, right: 24, bottom: 8, left: 0 }}>
              <defs>
                <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor={SEA_GREEN} stopOpacity={0.26} />
                  <stop offset="1" stopColor={SEA_GREEN} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke={GRID} strokeDasharray="2 4" />
              <XAxis
                dataKey="month"
                tickLine={false}
                axisLine={{ stroke: GRID }}
                interval={0}
                height={40}
                tick={(props) => <MonthTick {...props} points={points} />}
              />
              <YAxis
                tickFormatter={(v: number) => formatMoneyShort(v)}
                tickLine={false}
                axisLine={false}
                width={56}
                tickCount={7}
                tick={{ fill: MUTED, fontSize: 11, fontFamily: 'var(--font-mono)' }}
              />
              <Tooltip
                defaultIndex={points.length - 1}
                position={{ y: 0 }}
                reverseDirection={{ x: true }}
                offset={12}
                content={<ChartTooltip />}
                cursor={{ stroke: INK, strokeOpacity: 0.3, strokeDasharray: '3 3' }}
              />
              <Area
                type="linear"
                dataKey="won_cents"
                stroke={SEA_GREEN}
                strokeWidth={3}
                fill={`url(#${gradientId})`}
                dot={<Dot />}
                activeDot={{ r: 6, fill: SEA_GREEN, stroke: PANEL, strokeWidth: 2 }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
