import type { PlaceDetails } from '../../types/bookmark';
import { foldKeepLength, foldText, stripEmoji } from '../../utils/text';
import { AMBIGUOUS_NAMES, DISTRICTS_BY_CITY, PROVINCES, WORLD_CITIES } from './gazetteer';

interface GazetteerEntry {
  key: string;
  district: string | null;
  city: string;
}

const DISTRICT_ENTRIES: GazetteerEntry[] = Object.entries(DISTRICTS_BY_CITY).flatMap(
  ([city, districts]) =>
    districts.map((district) => ({ key: foldText(district), district, city })),
);

const CITY_ENTRIES: GazetteerEntry[] = [
  ...PROVINCES.map((city) => ({ key: foldText(city), district: null, city })),
  ...WORLD_CITIES.flatMap(([city, spellings]) =>
    spellings.map((key) => ({ key, district: null, city })),
  ),
];

const ALL_ENTRIES = [...DISTRICT_ENTRIES, ...CITY_ENTRIES];

const PLACE_SUFFIX = '(?:daki|deki|taki|teki|dan|den|tan|ten|da|de|ta|te|nin|nun|in|un|ya|ye)';

interface Hit {
  entry: GazetteerEntry;
  index: number;
}

function findHit(text: string, folded: string, entry: GazetteerEntry, trusted: boolean): Hit | null {
  const pattern = new RegExp(
    `(^|[^a-z0-9])${entry.key}((?:['’]${PLACE_SUFFIX})|${PLACE_SUFFIX})?(?![a-z0-9])`,
    'g',
  );
  for (let match = pattern.exec(folded); match; match = pattern.exec(folded)) {
    const index = match.index + (match[1]?.length ?? 0);
    if (trusted || !AMBIGUOUS_NAMES.has(entry.key)) {
      return { entry, index };
    }
    const first = text.charAt(index);
    if (match[2] && first !== first.toLowerCase()) {
      return { entry, index };
    }
  }
  return null;
}

function earliestHit(text: string, entries: GazetteerEntry[], trusted: boolean): Hit | null {
  const folded = foldKeepLength(text);
  let best: Hit | null = null;
  for (const entry of entries) {
    if (!folded.includes(entry.key)) {
      continue;
    }
    const hit = findHit(text, folded, entry, trusted);
    if (hit && (!best || hit.index < best.index)) {
      best = hit;
    }
  }
  return best;
}

interface PinInfo {
  name: string | null;
  district: string | null;
  city: string | null;
}

const PIN = /(?:📍|🗺|📌|(?:^|\n)\s*(?:adres|konum|location)\s*:)️?\s*([^\n#|]*)/i;

function readPin(text: string): PinInfo | null {
  const match = PIN.exec(text);
  if (!match) {
    return null;
  }
  const segment = (match[1] ?? '').split(/[☀-➿]|[\uD83C-\uD83E][\uDC00-\uDFFF]/)[0] ?? '';
  const info: PinInfo = { name: null, district: null, city: null };

  for (const rawPart of segment.split(/,| - | – |\//)) {
    const part = stripEmoji(rawPart).replace(/[.!]+$/, '').trim();
    if (!part) {
      continue;
    }
    const key = foldText(part);
    const entry = ALL_ENTRIES.find((candidate) => candidate.key === key);
    if (entry) {
      info.district ??= entry.district;
      info.city ??= entry.city;
    } else if (!info.name && part.length <= 60) {
      info.name = part;
    }
  }
  return info.name || info.district || info.city ? info : null;
}

interface MapPoint {
  name: string | null;
  latitude: number | null;
  longitude: number | null;
}

function decodeSegment(value: string): string {
  try {
    return decodeURIComponent(value.replace(/\+/g, ' ')).trim();
  } catch {
    return value.replace(/\+/g, ' ').trim();
  }
}

const COORDINATES = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/;

export function isMapUrl(url: string): boolean {
  return /^https?:\/\/(?:www\.)?(?:maps\.app\.goo\.gl|goo\.gl\/maps|maps\.google\.[a-z.]+|google\.[a-z.]+\/maps|maps\.apple\.com|yandex\.[a-z.]+\/(?:maps|harita)|(?:[a-z]+\.)?foursquare\.com\/v\/)/i.test(
    url,
  );
}

function readMapUrl(url: string): MapPoint | null {
  if (!isMapUrl(url)) {
    return null;
  }
  const point: MapPoint = { name: null, latitude: null, longitude: null };

  const placeName = /\/maps\/place\/([^/@?]+)/.exec(url);
  if (placeName?.[1]) {
    point.name = decodeSegment(placeName[1]);
  }
  const query = /[?&](?:q|query|ll)=([^&#]+)/.exec(url);
  const queryValue = query?.[1] ? decodeSegment(query[1]) : null;
  const coordinates =
    /@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/.exec(url) ??
    (queryValue ? COORDINATES.exec(queryValue) : null);

  if (coordinates) {
    point.latitude = Number(coordinates[1]);
    point.longitude = Number(coordinates[2]);
  }
  if (!point.name && queryValue && !COORDINATES.test(queryValue)) {
    point.name = queryValue;
  }
  return point;
}

export interface PlaceSource {
  text: string;
  url?: string;
}

export function extractPlace({ text, url }: PlaceSource): PlaceDetails | null {
  const mapPoint = url ? readMapUrl(url) : null;
  const pin = readPin(text);

  let district = pin?.district ?? null;
  let city = pin?.city ?? null;
  if (!district) {
    const hit = earliestHit(text, DISTRICT_ENTRIES, false);
    // iğnede başka şehir varsa metindeki ilçe onun değildir
    if (hit && (!city || city === hit.entry.city)) {
      district = hit.entry.district;
      city = hit.entry.city;
    }
  }
  city ??= earliestHit(text, CITY_ENTRIES, false)?.entry.city ?? null;

  const name = pin?.name ?? mapPoint?.name ?? null;
  const latitude = mapPoint?.latitude ?? null;
  const longitude = mapPoint?.longitude ?? null;

  if (!name && !district && !city && latitude === null) {
    return null;
  }
  return { name, district, city, address: null, latitude, longitude };
}

export function hasLocationPin(text: string): boolean {
  return readPin(text) !== null;
}
