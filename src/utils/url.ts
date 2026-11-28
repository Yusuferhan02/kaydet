import type { PlatformId } from '../types/bookmark';

const PLATFORM_HOSTS: ReadonlyArray<readonly [PlatformId, readonly string[]]> = [
  ['instagram', ['instagram.com', 'instagr.am']],
  ['tiktok', ['tiktok.com']],
  ['youtube', ['youtube.com', 'youtu.be', 'youtube-nocookie.com']],
  ['x', ['x.com', 'twitter.com']],
  ['reddit', ['reddit.com', 'redd.it']],
  ['vimeo', ['vimeo.com']],
];

const GLOBAL_TRACKING_PARAMS: ReadonlySet<string> = new Set([
  'fbclid',
  'gclid',
  'dclid',
  'msclkid',
  'yclid',
  'igsh',
  'igshid',
  'mc_cid',
  'mc_eid',
  'ref_src',
  'ref_url',
]);

// s, t, si başka sitelerde anlamlı olabiliyor
const PLATFORM_TRACKING_PARAMS: Readonly<Partial<Record<PlatformId, readonly string[]>>> = {
  instagram: ['img_index', 'hl'],
  tiktok: ['_r', '_t', 'is_from_webapp', 'sender_device', 'is_copy_url', 'lang'],
  youtube: ['si', 'feature', 'pp', 'ab_channel'],
  x: ['s', 't'],
  reddit: ['share_id', 'rdt'],
};

const URL_IN_TEXT = /\bhttps?:\/\/[^\s<>"'`]+|\bwww\.[^\s<>"'`]+/i;
const BARE_DOMAIN = /^(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:[/?#]\S*)?$/i;

export class InvalidUrlError extends Error {
  constructor(readonly input: string) {
    super(`Geçerli bir web bağlantısı değil: ${input.slice(0, 200)}`);
    this.name = 'InvalidUrlError';
  }
}

export interface ParsedLink {
  url: string;
  normalizedUrl: string;
  platform: PlatformId;
}

function trimTrailingPunctuation(candidate: string): string {
  let result = candidate.replace(/[.,;:!?…]+$/, '');
  // cümle içindeki kapanış parantezi URL'ye dahil olmasın
  while (result.endsWith(')') && result.split('(').length < result.split(')').length) {
    result = result.slice(0, -1).replace(/[.,;:!?…]+$/, '');
  }
  return result;
}

export function extractFirstUrl(text: string): string | null {
  const match = URL_IN_TEXT.exec(text);
  if (match) {
    return trimTrailingPunctuation(match[0]);
  }
  const trimmed = text.trim();
  return BARE_DOMAIN.test(trimmed) ? trimmed : null;
}

function matchesDomain(hostname: string, domain: string): boolean {
  return hostname === domain || hostname.endsWith(`.${domain}`);
}

export function detectPlatform(hostname: string): PlatformId {
  const host = hostname.toLowerCase();
  const entry = PLATFORM_HOSTS.find(([, domains]) =>
    domains.some((domain) => matchesDomain(host, domain)),
  );
  return entry ? entry[0] : 'web';
}

function toWebUrl(input: string): URL {
  const candidate = extractFirstUrl(input);
  if (!candidate) {
    throw new InvalidUrlError(input);
  }
  const withProtocol = /^https?:\/\//i.test(candidate) ? candidate : `https://${candidate}`;

  let parsed: URL;
  try {
    parsed = new URL(withProtocol);
  } catch {
    throw new InvalidUrlError(input);
  }
  if (!parsed.hostname.includes('.')) {
    throw new InvalidUrlError(input);
  }
  return parsed;
}

function youtubeVideoId(host: string, pathname: string): string | null {
  const segments = pathname.split('/').filter(Boolean);
  if (host === 'youtu.be') {
    return segments[0] ?? null;
  }
  const [kind, id] = segments;
  return kind === 'shorts' || kind === 'embed' || kind === 'live' ? (id ?? null) : null;
}

function buildNormalizedUrl(source: URL, platform: PlatformId): string {
  let host = source.hostname.toLowerCase().replace(/^(?:www|m|mobile)\./, '');
  let pathname = source.pathname;
  const params = new Map<string, string[]>();

  source.searchParams.forEach((value, key) => {
    const lowerKey = key.toLowerCase();
    const isTracking =
      lowerKey.startsWith('utm_') ||
      GLOBAL_TRACKING_PARAMS.has(lowerKey) ||
      (PLATFORM_TRACKING_PARAMS[platform]?.includes(lowerKey) ?? false);
    if (!isTracking) {
      params.set(key, [...(params.get(key) ?? []), value]);
    }
  });

  if (host === 'twitter.com') {
    host = 'x.com';
  }
  if (platform === 'youtube') {
    const videoId = youtubeVideoId(host, pathname);
    if (videoId) {
      host = 'youtube.com';
      pathname = '/watch';
      params.set('v', [videoId]);
    }
  }

  pathname = pathname.replace(/\/{2,}/g, '/').replace(/\/+$/, '');

  const query = [...params.keys()]
    .sort()
    .flatMap((key) =>
      (params.get(key) ?? []).map(
        (value) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`,
      ),
    )
    .join('&');

  // #/ hash route sayfayı belirliyor, diğer çapalar önemsiz
  const hash = /^#!?\//.test(source.hash) ? source.hash : '';
  const port = source.port ? `:${source.port}` : '';

  return `https://${host}${port}${pathname}${query ? `?${query}` : ''}${hash}`;
}

export function parseLink(input: string): ParsedLink {
  const parsed = toWebUrl(input);
  const platform = detectPlatform(parsed.hostname);
  return {
    url: parsed.toString(),
    normalizedUrl: buildNormalizedUrl(parsed, platform),
    platform,
  };
}

export function fallbackTitle(link: ParsedLink): string {
  const host = new URL(link.normalizedUrl).hostname;
  const names: Record<PlatformId, string> = {
    instagram: 'Instagram gönderisi',
    tiktok: 'TikTok videosu',
    youtube: 'YouTube videosu',
    x: 'X gönderisi',
    reddit: 'Reddit gönderisi',
    vimeo: 'Vimeo videosu',
    web: host,
  };
  return names[link.platform];
}
