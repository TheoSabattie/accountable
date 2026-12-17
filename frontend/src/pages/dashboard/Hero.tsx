import { ArrowDown, ArrowUp, CalendarDays, Plus } from 'lucide-react';
import { useForms } from '../../forms/FormsProvider';
import {
  formatDate,
  formatMoney,
  formatMoneyChange,
  formatPercent,
  monthLong,
  weekday,
} from '../../lib/format';
import type { Dashboard } from '../../lib/types';
import { t, tn } from '../../i18n';
import { RevenueChart } from './RevenueChart';

export function Hero({ data }: { data: Dashboard }) {
  const { openForm } = useForms();
  const h = data.hero;
  const change = h.won_this_month_cents - h.won_last_month_cents;
  const lastMonth = data.months[data.months.length - 2].month;

  return (
    <section className="panel hero" aria-label={t('dashboard.title')}>
      <div className="hero-left">
        <div className="dateline">
          <span className="dateline-date">
            <CalendarDays aria-hidden="true" />
            {weekday(data.today)} <b className="mono">{formatDate(data.today)}</b>
          </span>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => openForm({ kind: 'deal' })}
          >
            <Plus aria-hidden="true" />
            {t('deals.new')}
          </button>
        </div>
        <h1>{t('dashboard.title')}</h1>
        <p className="tagline">{t('dashboard.tagline')}</p>
        <p className="eyebrow hero-eyebrow">{t('dashboard.expectedRevenue')}</p>
        <p className="bigfig mono" data-testid="hero-expected">
          {formatMoney(h.expected_revenue_cents)}
        </p>
        <p className="bigsub" data-testid="hero-expected-sub">
          {tn('dashboard.expectedRevenueSub', h.open_deals, {
            value: formatMoney(h.open_pipeline_cents),
          })}
        </p>
        <div className="hero-figures">
          <div className="hero-figure">
            <p className="eyebrow">{t('dashboard.openPipeline')}</p>
            <p className="hero-value mono" data-testid="hero-open">
              {formatMoney(h.open_pipeline_cents)}
            </p>
            <p className="hero-foot">{tn('dashboard.openDeals', h.open_deals)}</p>
          </div>
          <div className="hero-figure">
            <p className="eyebrow">{t('dashboard.wonThisMonth')}</p>
            <p className="hero-value mono" data-testid="hero-month">
              {formatMoney(h.won_this_month_cents)}
            </p>
            <p className="hero-foot">
              <span className={`mono change ${change >= 0 ? 'up' : 'down'}`}>
                {change >= 0 ? (
                  <ArrowUp aria-hidden="true" className="change-arrow" />
                ) : (
                  <ArrowDown aria-hidden="true" className="change-arrow" />
                )}
                {formatMoneyChange(change)}
              </span>{' '}
              {t('dashboard.changeOn', { month: monthLong(lastMonth) })}
            </p>
          </div>
          <div className="hero-figure">
            <p className="eyebrow">{t('dashboard.won12')}</p>
            <p className="hero-value mono" data-testid="hero-won12">
              {formatMoney(h.won_12m_cents)}
            </p>
            <p className="hero-foot">{tn('n.deals', h.won_12m_count)}</p>
          </div>
          <div className="hero-figure">
            <p className="eyebrow">{t('dashboard.winRate')}</p>
            <p className="hero-value mono" data-testid="hero-winrate">
              {h.win_rate === null ? '–' : formatPercent(h.win_rate)}
            </p>
            <p className="hero-foot">
              {h.win_rate === null
                ? t('dashboard.noWinRate')
                : t('dashboard.winRateSub', { won: h.won_12m_count, lost: h.lost_12m_count })}
            </p>
          </div>
        </div>
      </div>
      <RevenueChart months={data.months} total={h.won_12m_cents} count={h.won_12m_count} />
    </section>
  );
}
