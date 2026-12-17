import type { ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import {
  ApiError,
  api,
  keys,
  queryClient,
  useDeleteActivity,
  useDeleteContact,
  useDeleteDeal,
  useDeleteOrganization,
  useMoveDeal,
  useSaveActivity,
  useSaveContact,
  useSaveDeal,
  useSaveOrganization,
} from './api';
import { todayIso } from './format';
import { fakeApi, reply, type FakeRequest } from '../test/fakeApi';
import { deal } from '../test/fixtures';

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

const sent = (requests: FakeRequest[]) => requests.map((r) => `${r.method} ${r.path}`);

describe('a request', () => {
  test('sends a JSON body and returns the JSON answer', async () => {
    const requests = fakeApi({ 'POST /things': ({ body }: FakeRequest) => ({ echo: body }) });
    expect(await api.post('/things', { a: 1 })).toEqual({ echo: { a: 1 } });
    expect(requests[0].body).toEqual({ a: 1 });
  });

  test('answered with No Content returns nothing', async () => {
    fakeApi({ 'DELETE /things/:id': undefined });
    expect(await api.delete('/things/1')).toBeUndefined();
  });

  test('that fails carries its status and the field codes of a 422', async () => {
    fakeApi({ 'PUT /things/:id': reply(422, { errors: { name: 'required' } }) });
    const error = await api.put('/things/1', {}).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 422, errors: { name: 'required' } });
  });

  test('that fails without field codes has none', async () => {
    fakeApi({ 'GET /things': reply(500, { detail: 'boom' }) });
    await expect(api.get('/things')).rejects.toMatchObject({ status: 500, errors: {} });
  });

  test('that fails with a body that is not JSON still gives its status', async () => {
    vi.stubGlobal('fetch', async () => new Response('<h1>Bad gateway</h1>', { status: 502 }));
    await expect(api.get('/things')).rejects.toMatchObject({ status: 502, errors: {} });
  });
});

describe('the writes', () => {
  test('save each kind of record with a POST when new, a PUT when it exists', async () => {
    const requests = fakeApi({
      'POST /:kind': {},
      'PUT /:kind/:id': {},
    });
    const { result } = renderHook(
      () => ({
        organization: useSaveOrganization(),
        contact: useSaveContact(),
        deal: useSaveDeal(),
        activity: useSaveActivity(),
      }),
      { wrapper },
    );
    const input = {} as never;
    await act(async () => {
      await result.current.organization.mutateAsync({ input });
      await result.current.organization.mutateAsync({ id: 1, input });
      await result.current.contact.mutateAsync({ input });
      await result.current.contact.mutateAsync({ id: 2, input });
      await result.current.deal.mutateAsync({ input });
      await result.current.deal.mutateAsync({ id: 3, input });
      await result.current.activity.mutateAsync({ input });
      await result.current.activity.mutateAsync({ id: 4, input });
    });
    expect(sent(requests)).toEqual([
      'POST /organizations',
      'PUT /organizations/1',
      'POST /contacts',
      'PUT /contacts/2',
      'POST /deals',
      'PUT /deals/3',
      'POST /activities',
      'PUT /activities/4',
    ]);
    expect(requests[4].body).toEqual({ today: todayIso() });
  });

  test('delete each kind of record, with the choice made for linked records', async () => {
    const requests = fakeApi({ 'DELETE /:kind/:id': undefined });
    const { result } = renderHook(
      () => ({
        organization: useDeleteOrganization(),
        contact: useDeleteContact(),
        deal: useDeleteDeal(),
        activity: useDeleteActivity(),
      }),
      { wrapper },
    );
    await act(async () => {
      await result.current.organization.mutateAsync({ id: 1 });
      await result.current.organization.mutateAsync({ id: 1, mode: 'all' });
      await result.current.contact.mutateAsync({ id: 2 });
      await result.current.contact.mutateAsync({ id: 2, deals: 'keep' });
      await result.current.deal.mutateAsync({ id: 3 });
      await result.current.activity.mutateAsync({ id: 4 });
    });
    expect(sent(requests)).toEqual([
      'DELETE /organizations/1',
      'DELETE /organizations/1?mode=all',
      'DELETE /contacts/2',
      'DELETE /contacts/2?deals=keep',
      'DELETE /deals/3',
      'DELETE /activities/4',
    ]);
  });

  test('move a deal to a stage and a place, as of today', async () => {
    const requests = fakeApi({ 'POST /deals/:id/move': { deals: [], new_customer: null } });
    const { result } = renderHook(() => useMoveDeal(), { wrapper });
    await act(() => result.current.mutateAsync({ id: 3, stage: 'won', index: 2 }));
    expect(requests[0]).toMatchObject({
      path: '/deals/3/move',
      body: { stage: 'won', index: 2, today: todayIso() },
    });
  });
});

describe('after a write', () => {
  afterEach(() => vi.useRealTimers());

  test('every other query is refreshed, and a deleted record’s data is dropped once unused', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const requests = fakeApi({ 'GET /deals': [], 'DELETE /deals/:id': undefined });
    queryClient.setQueryData(keys.deal(100), deal());
    queryClient.setQueryData(keys.deals, [deal()]);
    const { result } = renderHook(() => useDeleteDeal(), { wrapper });

    await act(() => result.current.mutateAsync({ id: 100 }));
    expect(queryClient.getQueryState(keys.deals)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(keys.deal(100))?.isInvalidated).toBe(false);
    expect(sent(requests)).not.toContain('GET /deals/100');

    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(queryClient.getQueryData(keys.deal(100))).toBeUndefined();
    expect(queryClient.getQueryData(keys.deals)).toBeDefined();
  });

  test('that failed, a record’s data is kept and refreshed', async () => {
    fakeApi({ 'DELETE /deals/:id': reply(500) });
    queryClient.setQueryData(keys.deal(100), deal());
    const { result } = renderHook(() => useDeleteDeal(), { wrapper });

    await act(() => result.current.mutateAsync({ id: 100 }).catch(() => {}));
    await waitFor(() =>
      expect(queryClient.getQueryState(keys.deal(100))?.isInvalidated).toBe(true),
    );
    expect(queryClient.getQueryData(keys.deal(100))).toBeDefined();
  });
});
