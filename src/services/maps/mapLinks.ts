import type { PlaceDetails } from '../../types/bookmark';

export interface MapLinks {
  primary: string;
  fallback: string;
}

export function placeQuery(place: PlaceDetails): string {
  const parts = [place.name, place.address, place.district, place.city].filter(
    (part): part is string => Boolean(part),
  );
  return [...new Set(parts)].join(', ');
}

export function buildMapLinks(place: PlaceDetails, os: 'android' | 'ios'): MapLinks | null {
  const query = placeQuery(place);
  const hasCoordinates = place.latitude !== null && place.longitude !== null;
  if (!query && !hasCoordinates) {
    return null;
  }

  const point = hasCoordinates ? `${place.latitude},${place.longitude}` : null;
  const encoded = encodeURIComponent(query);
  const webQuery = point ?? encoded;
  const fallback = `https://www.google.com/maps/search/?api=1&query=${webQuery}`;

  if (os === 'ios') {
    const primary = point
      ? `https://maps.apple.com/?ll=${point}&q=${encoded || point}`
      : `https://maps.apple.com/?q=${encoded}`;
    return { primary, fallback };
  }
  const label = place.name ? `(${encodeURIComponent(place.name)})` : '';
  return {
    primary: point ? `geo:${point}?q=${point}${label}` : `geo:0,0?q=${encoded}`,
    fallback,
  };
}
