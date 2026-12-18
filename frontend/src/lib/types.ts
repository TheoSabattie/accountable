/** The shapes the backend's JSON API returns (spec §4). Amounts are in cents. */

export type Stage = 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost';
export type Status = 'lead' | 'qualified' | 'customer';
export type ActivityType = 'note' | 'call' | 'email';

export const STAGES: Stage[] = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'];
export const OPEN_STAGES: Stage[] = ['new', 'qualified', 'proposal', 'negotiation'];
export const STATUSES: Status[] = ['lead', 'qualified', 'customer'];
export const ACTIVITY_TYPES: ActivityType[] = ['note', 'call', 'email'];

export type Meta = {
  stages: { code: Stage; probability: number; open: boolean }[];
  statuses: Status[];
  activity_types: ActivityType[];
  today: string;
};

export type Organization = {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  contact_count: number;
  deal_count: number;
  open_deal_count: number;
  open_pipeline_cents: number;
  created_at: string;
  updated_at: string;
};

export type Contact = {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  organization_name: string | null;
  status: Status;
  created_at: string;
  updated_at: string;
};

export type Deal = {
  id: number;
  name: string;
  organization_id: number | null;
  organization_name: string | null;
  contact_id: number | null;
  contact_name: string | null;
  stage: Stage;
  value_cents: number;
  probability: number;
  close_date: string | null;
  position: number;
  expected_revenue_cents: number;
  is_late: boolean;
  created_at: string;
  updated_at: string;
};

export type Activity = {
  id: number;
  type: ActivityType;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  follow_up_done: boolean;
  contact_id: number | null;
  contact_name: string | null;
  deal_id: number | null;
  deal_name: string | null;
  created_at: string;
  updated_at: string;
};

export type StageChange = {
  id: number;
  from_stage: Stage;
  to_stage: Stage;
  changed_at: string;
  deal_id: number;
  deal_name: string;
};

export type TimelineEntry =
  | ({ kind: 'activity'; at: string } & Activity)
  | ({ kind: 'stage_change'; at: string } & StageChange);

export type OrganizationDetail = Organization & { contacts: Contact[]; deals: Deal[] };
export type ContactDetail = Contact & { deals: Deal[]; timeline: TimelineEntry[] };
export type DealDetail = Deal & { timeline: TimelineEntry[] };

export type NewCustomer = { id: number; name: string } | null;
export type SavedDeal = Deal & { new_customer: NewCustomer };
export type MoveResult = { deals: Deal[]; new_customer: NewCustomer };

export type OrganizationImpact = {
  name: string;
  contacts: number;
  deals: number;
  activities: number;
  deals_kept_without_contact: { id: number; name: string }[];
};
export type ContactImpact = {
  name: string;
  deals: number;
  activities: number;
  activities_with_deals: number;
};
export type DealImpact = { name: string; activities: number };

export type Dashboard = {
  today: string;
  hero: {
    expected_revenue_cents: number;
    open_pipeline_cents: number;
    open_deals: number;
    late_deals: number;
    won_this_month_cents: number;
    won_this_month_count: number;
    won_last_month_cents: number;
    won_12m_cents: number;
    won_12m_count: number;
    lost_12m_count: number;
    win_rate: number | null;
  };
  months: { month: string; won_cents: number; won_count: number }[];
  stages: { stage: Stage; count: number; value_cents: number; expected_cents: number }[];
  funnel: { stage: Stage; count: number; value_cents: number; share: number | null }[];
  follow_ups: {
    overdue: Activity[];
    today: Activity[];
    next_14_days: Activity[];
    later: Activity[];
  };
  recent: TimelineEntry[];
};
