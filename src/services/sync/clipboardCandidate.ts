import { extractFirstUrl, parseLink, type ParsedLink } from '../../utils/url';
import { isPublicHttpUrl } from '../http/httpClient';

const SECRET_PARAMS = new Set([
  'token', 'access_token', 'refresh_token', 'id_token', 'auth', 'password', 'secret', 'otp',
  'code', 'sig', 'signature', 'api_key', 'apikey', 'session', 'sessionid',
]);
const SECRET_PATH = /(reset[-_]?password|password[-_]?reset|magic[-_]?link|verify[-_]?email|oauth)/i;

function carriesSecret(url: string): boolean {
  const parsed = new URL(url);
  let hasSecretParam = false;
  parsed.searchParams.forEach((_, key) => {
    hasSecretParam ||= SECRET_PARAMS.has(key.toLowerCase());
  });
  return hasSecretParam || Boolean(parsed.username || parsed.password) || SECRET_PATH.test(parsed.pathname);
}

export async function findClipboardCandidate(
  text: string,
  isSaved: (url: string) => Promise<boolean>,
  dismissed: ReadonlySet<string>,
): Promise<ParsedLink | null> {
  if (!extractFirstUrl(text)) {
    return null;
  }
  let link: ParsedLink;
  try {
    link = parseLink(text);
  } catch {
    return null;
  }
  if (!isPublicHttpUrl(link.url) || carriesSecret(link.url) || dismissed.has(link.normalizedUrl)) {
    return null;
  }
  return (await isSaved(link.url)) ? null : link;
}
