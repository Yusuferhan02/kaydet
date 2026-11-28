// Eski Türkçe siteler windows-1254 kullanıyor, Hermes sadece UTF-8 çözüyor.

const WINDOWS_PUNCTUATION: Readonly<Record<number, string>> = {
  0x80: '€', 0x82: '‚', 0x84: '„', 0x85: '…', 0x8a: 'Š', 0x8b: '‹', 0x8c: 'Œ', 0x91: '‘',
  0x92: '’', 0x93: '“', 0x94: '”', 0x95: '•', 0x96: '–', 0x97: '—', 0x99: '™', 0x9a: 'š',
  0x9b: '›', 0x9c: 'œ', 0x9f: 'Ÿ',
};

const TURKISH_LETTERS: Readonly<Record<number, string>> = {
  0xd0: 'Ğ', 0xdd: 'İ', 0xde: 'Ş', 0xf0: 'ğ', 0xfd: 'ı', 0xfe: 'ş',
};

const TURKISH_CHARSETS = new Set(['windows-1254', 'iso-8859-9', 'latin5', 'cp1254']);
const WESTERN_CHARSETS = new Set(['windows-1252', 'iso-8859-1', 'latin1', 'cp1252']);

const CHARSET = /charset\s*=\s*["']?\s*([\w-]+)/i;

function decodeSingleByte(bytes: Uint8Array, isTurkish: boolean): string {
  const chunks: string[] = [];
  for (let start = 0; start < bytes.length; start += 8192) {
    let chunk = '';
    for (const byte of bytes.subarray(start, start + 8192)) {
      chunk +=
        (isTurkish ? TURKISH_LETTERS[byte] : undefined) ??
        WINDOWS_PUNCTUATION[byte] ??
        String.fromCharCode(byte);
    }
    chunks.push(chunk);
  }
  return chunks.join('');
}

function detectCharset(bytes: Uint8Array, contentType: string): string {
  const fromHeader = CHARSET.exec(contentType)?.[1];
  if (fromHeader) {
    return fromHeader.toLowerCase();
  }
  const head = String.fromCharCode(...bytes.subarray(0, 4096));
  return (CHARSET.exec(head)?.[1] ?? 'utf-8').toLowerCase();
}

export function decodeHtml(bytes: Uint8Array, contentType: string): string {
  const charset = detectCharset(bytes, contentType);
  if (TURKISH_CHARSETS.has(charset)) {
    return decodeSingleByte(bytes, true);
  }
  if (WESTERN_CHARSETS.has(charset)) {
    return decodeSingleByte(bytes, false);
  }
  return new TextDecoder().decode(bytes);
}
