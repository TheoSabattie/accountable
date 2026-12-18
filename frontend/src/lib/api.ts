/** Typed client for the backend's JSON API, with TanStack Query hooks. */
import {
  QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import { todayIso } from './format';
import type {
  Activity,
  ContactDetail,
  ContactImpact,
  Contact,
  Dashboard,
  Deal,
  DealDetail,
  DealImpact,
  Meta,
  MoveResult,
  Organization,
  OrganizationDetail,
  OrganizationImpact,
  SavedDeal,
  Stage,
} from './types';

/** A failed request. `errors` holds one code per field for a 422. */
export class ApiError extends Error {
  constructor(
    public status: number,
    public errors: Record<string, string> = {},
  ) {
    super(`Request failed with status ${status}`);
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    let errors = {};
    try {
      errors = (await response.json()).errors ?? {};
    } catch {
      // Not JSON: no field errors.
    }
    throw new ApiError(response.status, errors);
  }
  return response.status === 204 ? (undefined as T) : response.json();
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body: unknown) => request<T>('POST', path, body),
  put: <T>(path: string, body: unknown) => request<T>('PUT', path, body),
  delete: (path: string) => request<void>('DELETE', path),
};

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 5_000 },
  },
});

export const keys = {
  meta: ['meta'] as const,
  dashboard: ['dashboard'] as const,
  organizations: ['organizations'] as const,
  organization: (id: number) => ['organizations', id] as const,
  contacts: ['contacts'] as const,
  contact: (id: number) => ['contacts', id] as const,
  deals: ['deals'] as const,
  deal: (id: number) => ['deals', id] as const,
  impact: (kind: string, id: number) => ['impact', kind, id] as const,
};

// Reading

export const useMeta = () =>
  useQuery({ queryKey: keys.meta, queryFn: () => api.get<Meta>('/meta'), staleTime: Infinity });
export const useDashboard = () =>
  useQuery({
    queryKey: keys.dashboard,
    queryFn: () => api.get<Dashboard>('/dashboard'),
    staleTime: 0,
  });
export const useOrganizations = () =>
  useQuery({
    queryKey: keys.organizations,
    queryFn: () => api.get<Organization[]>('/organizations'),
  });
export const useOrganization = (id: number) =>
  useQuery({
    queryKey: keys.organization(id),
    queryFn: () => api.get<OrganizationDetail>(`/organizations/${id}`),
  });
export const useContacts = () =>
  useQuery({ queryKey: keys.contacts, queryFn: () => api.get<Contact[]>('/contacts') });
export const useContact = (id: number) =>
  useQuery({
    queryKey: keys.contact(id),
    queryFn: () => api.get<ContactDetail>(`/contacts/${id}`),
  });
export const useDeals = () =>
  useQuery({ queryKey: keys.deals, queryFn: () => api.get<Deal[]>('/deals') });
export const useDeal = (id: number) =>
  useQuery({ queryKey: keys.deal(id), queryFn: () => api.get<DealDetail>(`/deals/${id}`) });

export const useOrganizationImpact = (id: number) =>
  useQuery({
    queryKey: keys.impact('organization', id),
    queryFn: () => api.get<OrganizationImpact>(`/organizations/${id}/delete-impact`),
    // Fetched afresh at each opening: old counts never show, even for a moment.
    staleTime: 0,
    gcTime: 0,
  });
export const useContactImpact = (id: number) =>
  useQuery({
    queryKey: keys.impact('contact', id),
    queryFn: () => api.get<ContactImpact>(`/contacts/${id}/delete-impact`),
    // Fetched afresh at each opening: old counts never show, even for a moment.
    staleTime: 0,
    gcTime: 0,
  });
export const useDealImpact = (id: number) =>
  useQuery({
    queryKey: keys.impact('deal', id),
    queryFn: () => api.get<DealImpact>(`/deals/${id}/delete-impact`),
    // Fetched afresh at each opening: old counts never show, even for a moment.
    staleTime: 0,
    gcTime: 0,
  });

// Writing. Every write refreshes every list, page and figure, since a change
// to one record can change counts and totals elsewhere.

function useWrite<TArgs, TResult>(
  fn: (args: TArgs) => Promise<TResult>,
  /** Queries of a deleted record: dropped rather than fetched again (a 404). */
  forget?: (args: TArgs) => QueryKey[],
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSettled: (_result, error, args) => {
      const forgotten = error ? [] : (forget?.(args) ?? []);
      const dropped = forgotten.map((key) => JSON.stringify(key));
      // Once the page showing the deleted record has gone, drop its data.
      window.setTimeout(() => {
        for (const key of forgotten)
          client.removeQueries({ queryKey: key, exact: true, type: 'inactive' });
      }, 1000);
      return client.invalidateQueries({
        predicate: (query) => !dropped.includes(JSON.stringify(query.queryKey)),
      });
    },
  });
}

export type OrganizationInput = {
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
};
export type ContactInput = {
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  status: string;
};
export type DealInput = {
  name: string;
  organization_id: number | null;
  contact_id: number | null;
  stage: Stage;
  value_cents: number | null;
  probability: number | null;
  close_date: string | null;
};
export type ActivityInput = {
  type: string;
  description: string;
  occurred_at: string | null;
  follow_up_date: string | null;
  follow_up_done: boolean;
  contact_id?: number | null;
  deal_id?: number | null;
};

export const useSaveOrganization = () =>
  useWrite(({ id, input }: { id?: number; input: OrganizationInput }) =>
    id
      ? api.put<Organization>(`/organizations/${id}`, input)
      : api.post<Organization>('/organizations', input),
  );
export const useDeleteOrganization = () =>
  useWrite(
    ({ id, mode }: { id: number; mode?: 'all' | 'keep' }) =>
      api.delete(`/organizations/${id}${mode ? `?mode=${mode}` : ''}`),
    ({ id }) => [keys.organization(id), keys.impact('organization', id)],
  );

export const useSaveContact = () =>
  useWrite(({ id, input }: { id?: number; input: ContactInput }) =>
    id ? api.put<Contact>(`/contacts/${id}`, input) : api.post<Contact>('/contacts', input),
  );
export const useDeleteContact = () =>
  useWrite(
    ({ id, deals }: { id: number; deals?: 'delete' | 'keep' }) =>
      api.delete(`/contacts/${id}${deals ? `?deals=${deals}` : ''}`),
    ({ id }) => [keys.contact(id), keys.impact('contact', id)],
  );

export const useSaveDeal = () =>
  useWrite(({ id, input }: { id?: number; input: DealInput }) => {
    const body = { ...input, today: todayIso() };
    return id ? api.put<SavedDeal>(`/deals/${id}`, body) : api.post<SavedDeal>('/deals', body);
  });
export const useDeleteDeal = () =>
  useWrite(
    ({ id }: { id: number }) => api.delete(`/deals/${id}`),
    ({ id }) => [keys.deal(id), keys.impact('deal', id)],
  );

export const moveDeal = (id: number, stage: Stage, index: number) =>
  api.post<MoveResult>(`/deals/${id}/move`, { stage, index, today: todayIso() });
export const useMoveDeal = () =>
  useWrite(({ id, stage, index }: { id: number; stage: Stage; index: number }) =>
    moveDeal(id, stage, index),
  );

export const useSaveActivity = () =>
  useWrite(({ id, input }: { id?: number; input: Partial<ActivityInput> }) =>
    id ? api.put<Activity>(`/activities/${id}`, input) : api.post<Activity>('/activities', input),
  );
export const useDeleteActivity = () =>
  useWrite(({ id }: { id: number }) => api.delete(`/activities/${id}`));
