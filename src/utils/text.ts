const COMBINING_MARKS = /[̀-ͯ]/g;

// SQLite LIKE İ/ı, ç, ş, ğ eşleştiremiyor. Hem kayıt hem sorgu buradan geçer.
export function foldText(value: string): string {
  return value
    .replace(/[İIı]/g, 'i')
    .toLowerCase()
    .normalize('NFD')
    .replace(COMBINING_MARKS, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function cleanText(value: string | null | undefined): string {
  return (value ?? '').replace(/\r\n?/g, '\n').trim();
}

export function nullableText(value: string | null | undefined): string | null {
  const cleaned = cleanText(value);
  return cleaned.length > 0 ? cleaned : null;
}

// foldText gibi ama uzunluk değişmez, bulunan index orijinalde de geçerli.
export function foldKeepLength(value: string): string {
  let result = '';
  for (let index = 0; index < value.length; index += 1) {
    const char = value.charAt(index);
    if (char === 'İ' || char === 'I' || char === 'ı') {
      result += 'i';
    } else {
      result += char.toLowerCase().normalize('NFD').charAt(0);
    }
  }
  return result;
}

const EMOJI = /[☀-➿⬀-⯿️‍⃣]|[\uD83C-\uD83E][\uDC00-\uDFFF]/g;

export function stripEmoji(value: string): string {
  return value.replace(EMOJI, ' ').replace(/[ \t]+/g, ' ').trim();
}

// Sadece ekranda: f ile i arasına görünmez karakter koyar. Kaydedilen veriye uygulama.
export function breakFiLigature(value: string): string {
  return value.replace(/fi/g, `f${String.fromCharCode(0x200c)}i`);
}
