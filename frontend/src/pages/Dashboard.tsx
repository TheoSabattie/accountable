import { useDashboard } from '../lib/api';
import { PageState } from './PageState';
import { Hero } from './dashboard/Hero';
import { PipelineByStage } from './dashboard/PipelineByStage';
import { Funnel } from './dashboard/Funnel';
import { FollowUps } from './dashboard/FollowUps';
import { RecentActivity } from './dashboard/RecentActivity';

export function Dashboard() {
  const dashboard = useDashboard();
  if (!dashboard.data) return <PageState error={dashboard.error} />;
  const data = dashboard.data;
  return (
    <>
      <Hero data={data} />
      <div className="dashboard-row">
        <PipelineByStage data={data.stages} />
        <Funnel data={data.funnel} />
      </div>
      <div className="dashboard-row">
        <FollowUps data={data.follow_ups} />
        <RecentActivity entries={data.recent} />
      </div>
    </>
  );
}
