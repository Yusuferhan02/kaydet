import type { FetchLike, HttpResponseLike } from '../../src/services/http/httpClient';

export interface FakeReply {
  status?: number;
  contentType?: string;
  body?: string | Uint8Array;
  finalUrl?: string;
  error?: Error;
  hang?: boolean;
}

export interface RecordedRequest {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | undefined;
}

export function createFakeFetch(routes: Array<[string, FakeReply]>) {
  const requests: RecordedRequest[] = [];
  const fetch: FetchLike = (url, init) => {
    requests.push({
      url,
      method: init?.method ?? 'GET',
      headers: init?.headers ?? {},
      body: init?.body,
    });
    const reply = routes.find(([part]) => url.includes(part))?.[1] ?? { status: 404 };
    if (reply.hang) {
      return new Promise<HttpResponseLike>((_, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
      });
    }
    if (reply.error) {
      return Promise.reject(reply.error);
    }
    const bytes =
      typeof reply.body === 'string'
        ? new TextEncoder().encode(reply.body)
        : (reply.body ?? new Uint8Array());
    const status = reply.status ?? 200;
    return Promise.resolve({
      status,
      url: reply.finalUrl ?? url,
      headers: {
        get: (name: string) =>
          name.toLowerCase() === 'content-type'
            ? (reply.contentType ?? 'text/html; charset=utf-8')
            : null,
      },
      arrayBuffer: async () => bytes.slice().buffer as ArrayBuffer,
    });
  };
  return { fetch, requests };
}
