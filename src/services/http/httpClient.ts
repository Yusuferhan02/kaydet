export interface HttpRequestInit {
  method?: 'GET' | 'POST';
  headers?: Record<string, string>;
  body?: string;
  signal?: AbortSignal;
}

export interface HttpResponseLike {
  status: number;
  url: string;
  headers: { get(name: string): string | null };
  arrayBuffer(): Promise<ArrayBuffer>;
}

export type FetchLike = (url: string, init?: HttpRequestInit) => Promise<HttpResponseLike>;

export const NETWORK_TIMEOUT_MS = 5_000;
const MAX_BODY_BYTES = 5 * 1024 * 1024;

export class NetworkError extends Error {
  constructor(readonly reason: 'timeout' | 'network') {
    super(reason === 'timeout' ? 'Sunucu zamanında yanıt vermedi.' : 'Bağlantı kurulamadı.');
    this.name = 'NetworkError';
  }
}

export interface HttpResult {
  status: number;
  finalUrl: string;
  contentType: string;
  bytes: Uint8Array;
}

export async function httpRequest(
  fetch: FetchLike,
  url: string,
  init: Omit<HttpRequestInit, 'signal'> = {},
  timeoutMs: number = NETWORK_TIMEOUT_MS,
): Promise<HttpResult> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new NetworkError('timeout'));
      controller.abort();
    }, timeoutMs);
  });

  const run = async (): Promise<HttpResult> => {
    const response = await fetch(url, { ...init, signal: controller.signal });
    const declaredSize = Number(response.headers.get('content-length') ?? 0);
    const bytes =
      declaredSize > MAX_BODY_BYTES
        ? new Uint8Array()
        : new Uint8Array(await response.arrayBuffer());
    return {
      status: response.status,
      finalUrl: response.url || url,
      contentType: (response.headers.get('content-type') ?? '').toLowerCase(),
      bytes,
    };
  };

  try {
    return await Promise.race([run(), timeout]);
  } catch (error) {
    throw error instanceof NetworkError ? error : new NetworkError('network');
  } finally {
    clearTimeout(timer);
  }
}

const PRIVATE_SUFFIXES = ['.local', '.localhost', '.internal', '.lan', '.home.arpa'];

function isPrivateIpv4(host: string): boolean {
  const match = /^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(host);
  if (!match) {
    return false;
  }
  const first = Number(match[1]);
  const second = Number(match[2]);
  return (
    first === 0 ||
    first === 10 ||
    first === 127 ||
    (first === 100 && second >= 64 && second <= 127) ||
    (first === 169 && second === 254) ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 168)
  );
}

// paylaşılan link yerel ağa istek attıramasın
export function isPublicHttpUrl(url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  const host = parsed.hostname.toLowerCase().replace(/\.$/, '');
  return (
    (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
    host.includes('.') &&
    !host.includes(':') &&
    !PRIVATE_SUFFIXES.some((suffix) => host.endsWith(suffix)) &&
    !isPrivateIpv4(host)
  );
}
