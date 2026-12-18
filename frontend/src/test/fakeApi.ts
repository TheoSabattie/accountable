/**
 * A fake backend behind `fetch`: each route ("GET /deals/:id") gives a JSON
 * body, or a function of the request that returns one or a `reply(...)`.
 */
import { vi } from 'vitest';

export type FakeRequest = {
  method: string;
  path: string;
  params: Record<string, string>;
  body: unknown;
};
type Reply = { status: number; body?: unknown };
type Route = unknown | ((request: FakeRequest) => unknown);

const REPLY = Symbol('reply');

/** An answer with a status, such as `reply(422, { errors: { name: 'required' } })`. */
export const reply = (status: number, body?: unknown) => ({ [REPLY]: true, status, body }) as Reply;

const isReply = (value: unknown): value is Reply =>
  typeof value === 'object' && value !== null && REPLY in value;

function match(pattern: string, path: string): Record<string, string> | undefined {
  const want = pattern.split('/');
  const got = path.split('/');
  if (want.length !== got.length) return undefined;
  const params: Record<string, string> = {};
  for (const [i, part] of want.entries()) {
    if (part.startsWith(':')) params[part.slice(1)] = got[i];
    else if (part !== got[i]) return undefined;
  }
  return params;
}

function respond({ status, body }: Reply) {
  if (status === 204) return new Response(null, { status });
  return new Response(JSON.stringify(body ?? {}), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** Stubs `fetch` with these routes and returns every request made, in order. */
export function fakeApi(routes: Record<string, Route>) {
  const requests: FakeRequest[] = [];
  vi.stubGlobal('fetch', async (input: string, init: RequestInit = {}) => {
    const url = new URL(input, 'http://localhost');
    const method = init.method ?? 'GET';
    const path = url.pathname.replace(/^\/api/, '') + url.search;
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
    for (const [key, route] of Object.entries(routes)) {
      const [routeMethod, pattern] = key.split(' ');
      const params =
        routeMethod === method ? match(pattern, url.pathname.replace(/^\/api/, '')) : undefined;
      if (!params) continue;
      const request = { method, path, params, body };
      requests.push(request);
      const result = typeof route === 'function' ? await route(request) : route;
      if (isReply(result)) return respond(result);
      return respond({
        status: method === 'DELETE' && result === undefined ? 204 : 200,
        body: result,
      });
    }
    requests.push({ method, path, params: {}, body });
    return respond({ status: 404, body: { detail: `No fake route for ${method} ${path}` } });
  });
  return requests;
}
