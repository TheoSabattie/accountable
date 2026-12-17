/** Sample records for unit tests: each builder takes the fields a test cares about. */
import type {
  Activity,
  Contact,
  Dashboard,
  Deal,
  Meta,
  Organization,
  StageChange,
  TimelineEntry,
} from '../lib/types';

const STAMP = '2026-12-01T10:00:00Z';

export const meta: Meta = {
  stages: [
    { code: 'new', probability: 10, open: true },
    { code: 'qualified', probability: 25, open: true },
    { code: 'proposal', probability: 50, open: true },
    { code: 'negotiation', probability: 75, open: true },
    { code: 'won', probability: 100, open: false },
    { code: 'lost', probability: 0, open: false },
  ],
  statuses: ['lead', 'qualified', 'customer'],
  activity_types: ['note', 'call', 'email'],
  today: '2026-12-15',
};

export const organization = (fields: Partial<Organization> = {}): Organization => ({
  id: 1,
  name: 'Acme Corp',
  website: 'acme.example',
  industry: 'Software',
  notes: null,
  contact_count: 1,
  deal_count: 1,
  open_deal_count: 1,
  open_pipeline_cents: 1_200_000,
  created_at: STAMP,
  updated_at: STAMP,
  ...fields,
});

export const contact = (fields: Partial<Contact> = {}): Contact => ({
  id: 10,
  name: 'Jane Doe',
  email: 'jane@acme.example',
  phone: '+1 555 100 2000',
  job_title: 'Buyer',
  organization_id: 1,
  organization_name: 'Acme Corp',
  status: 'lead',
  created_at: STAMP,
  updated_at: STAMP,
  ...fields,
});

export const deal = (fields: Partial<Deal> = {}): Deal => ({
  id: 100,
  name: 'Acme renewal',
  organization_id: 1,
  organization_name: 'Acme Corp',
  contact_id: 10,
  contact_name: 'Jane Doe',
  stage: 'proposal',
  value_cents: 1_200_000,
  probability: 50,
  close_date: '2026-12-31',
  position: 0,
  expected_revenue_cents: 600_000,
  is_late: false,
  created_at: STAMP,
  updated_at: STAMP,
  ...fields,
});

export const activity = (fields: Partial<Activity> = {}): Activity => ({
  id: 1000,
  type: 'call',
  description: 'Talked through pricing',
  occurred_at: '2026-12-10T14:30:00Z',
  follow_up_date: null,
  follow_up_done: false,
  contact_id: 10,
  contact_name: 'Jane Doe',
  deal_id: 100,
  deal_name: 'Acme renewal',
  created_at: STAMP,
  updated_at: STAMP,
  ...fields,
});

export const stageChange = (fields: Partial<StageChange> = {}): StageChange => ({
  id: 5000,
  from_stage: 'qualified',
  to_stage: 'proposal',
  changed_at: '2026-12-05T09:00:00Z',
  deal_id: 100,
  deal_name: 'Acme renewal',
  ...fields,
});

export const activityEntry = (fields: Partial<Activity> = {}): TimelineEntry => {
  const a = activity(fields);
  return { kind: 'activity', at: a.occurred_at, ...a };
};

export const stageChangeEntry = (fields: Partial<StageChange> = {}): TimelineEntry => {
  const change = stageChange(fields);
  return { kind: 'stage_change', at: change.changed_at, ...change };
};

export const dashboard = (fields: Partial<Dashboard> = {}): Dashboard => ({
  today: '2026-12-15',
  hero: {
    expected_revenue_cents: 600_000,
    open_pipeline_cents: 1_200_000,
    open_deals: 1,
    late_deals: 0,
    won_this_month_cents: 500_000,
    won_this_month_count: 1,
    won_last_month_cents: 250_000,
    won_12m_cents: 4_000_000,
    won_12m_count: 8,
    lost_12m_count: 2,
    win_rate: 80,
  },
  months: Array.from({ length: 12 }, (_, i) => ({
    month: `2026-${String(i + 1).padStart(2, '0')}`,
    won_cents: (i + 1) * 100_000,
    won_count: 1,
  })),
  stages: (['new', 'qualified', 'proposal', 'negotiation'] as const).map((stage, i) => ({
    stage,
    count: i + 1,
    value_cents: (i + 1) * 1_000_000,
    expected_cents: (i + 1) * 250_000,
  })),
  funnel: (['new', 'qualified', 'proposal', 'negotiation', 'won'] as const).map((stage, i) => ({
    stage,
    count: 10 - 2 * i,
    value_cents: (10 - 2 * i) * 1_000_000,
    share: 100 - 20 * i,
  })),
  follow_ups: {
    overdue: [
      activity({ id: 1001, description: 'Send revised quote', follow_up_date: '2026-12-10' }),
    ],
    today: [
      activity({ id: 1002, description: 'Confirm demo agenda', follow_up_date: '2026-12-15' }),
    ],
    next_14_days: [],
    later: [],
  },
  recent: [activityEntry(), stageChangeEntry()],
  ...fields,
});
