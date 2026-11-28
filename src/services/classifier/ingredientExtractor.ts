import type { NewIngredientInput } from '../../types/bookmark';
import { foldKeepLength, foldText, stripEmoji } from '../../utils/text';

const MAX_INGREDIENTS = 60;
const MAX_NAME_LENGTH = 60;
const MAX_NAME_WORDS = 8;
const MAX_BARE_ITEM_WORDS = 5;

// [gösterilen birim, yazılışları]
const UNITS: ReadonlyArray<readonly [string, readonly string[]]> = [
  ['su bardağı', ['su bardagi', 'su bardak', 's.b.']],
  ['çay bardağı', ['cay bardagi', 'cay bardak', 'c.b.']],
  ['yemek kaşığı', ['yemek kasigi', 'yemek kasik', 'y.k.', 'yk']],
  ['tatlı kaşığı', ['tatli kasigi', 'tatli kasik', 't.k.']],
  ['çay kaşığı', ['cay kasigi', 'cay kasik', 'c.k.']],
  ['kahve fincanı', ['kahve fincani']],
  ['fincan', ['fincan']],
  ['bardak', ['bardak']],
  ['kase', ['kase']],
  ['kaşık', ['kasik']],
  ['kg', ['kilogram', 'kilo', 'kg']],
  ['g', ['grams', 'gram', 'gr', 'g']],
  ['mg', ['mg']],
  ['ml', ['mililitre', 'milliliter', 'ml']],
  ['cl', ['cl']],
  ['litre', ['litres', 'liters', 'litre', 'liter', 'lt', 'l']],
  ['cup', ['cups', 'cup']],
  ['tbsp', ['tablespoons', 'tablespoon', 'tbsp', 'tbs']],
  ['tsp', ['teaspoons', 'teaspoon', 'tsp']],
  ['oz', ['ounces', 'ounce', 'oz']],
  ['lb', ['pounds', 'pound', 'lbs', 'lb']],
  ['adet', ['adet']],
  ['tane', ['tane']],
  ['paket', ['paket']],
  ['demet', ['demet']],
  ['diş', ['dis']],
  ['tutam', ['tutam']],
  ['dilim', ['dilim']],
  ['kutu', ['kutu']],
  ['avuç', ['avuc']],
  ['clove', ['cloves', 'clove']],
  ['pinch', ['pinches', 'pinch']],
  ['slice', ['slices', 'slice']],
  ['can', ['cans']],
];

// uzun olan önce: "su bardagi", "bardak"tan önce denenmeli
const UNIT_ALIASES: ReadonlyArray<readonly [string, string]> = UNITS.flatMap(([unit, aliases]) =>
  aliases.map((alias) => [alias, unit] as const),
).sort((a, b) => b[0].length - a[0].length);

const FRACTIONS: Readonly<Record<string, number>> = {
  '½': 0.5,
  '¼': 0.25,
  '¾': 0.75,
  '⅓': 1 / 3,
  '⅔': 2 / 3,
};

const NUMBER_WORDS: ReadonlyArray<readonly [string, number]> = [
  ['bir bucuk', 1.5],
  ['yarim', 0.5],
  ['ceyrek', 0.25],
  ['bir', 1],
  ['iki', 2],
  ['uc', 3],
  ['dort', 4],
  ['bes', 5],
  ['half a', 0.5],
];

const NOT_FOOD_START =
  /^(?:dk|dakika\w*|saat\w*|saniye\w*|derece\w*|°|kisilik|porsiyon\w*|tl|try|usd|eur|₺|\$|€|£|gun\w*|hafta\w*|ay|yil\w*|bin|milyon|min|mins|minutes?|hours?|degrees?|servings?|people|kcal|kalori|km|cm|x)(?![a-z])/;

// birimsiz satır ("3 yumurta") sadece bunlarla kabul
const COUNTABLE_FOODS: ReadonlySet<string> = new Set([
  'yumurta', 'yumurtanin', 'domates', 'sogan', 'patates', 'biber', 'havuc', 'limon', 'elma', 'muz',
  'salatalik', 'kabak', 'patlican', 'portakal', 'avokado', 'sarimsak', 'mantar', 'lavas',
  'yufka', 'egg', 'eggs', 'onion', 'onions', 'tomato', 'tomatoes', 'potato', 'potatoes',
  'carrot', 'carrots', 'lemon', 'lemons', 'banana', 'bananas', 'apple', 'apples', 'avocado',
  'avocados',
]);

const SECTION_START = /^(?:[a-z ]{0,30}\b)?(?:malzemeler(?:i)?|malzeme listesi|ingredients)\b\s*(?:\([^)]*\))?\s*(:|$)/;
const SECTION_END =
  /^(?:yapilisi|hazirlanisi|hazirlanis|yapimi|nasil yapilir|tarif|pisirme|instructions|method|directions|preparation|steps)\b\s*(:|$)/;

const LINE_BREAKS = /\n|\r|•|·|▪|●|◦|‣|;|✅|✔|☑|🔸|🔹|👉/;

function cleanLine(line: string): string {
  return stripEmoji(line)
    .replace(/#\S+/g, ' ')
    .replace(/^\s*(?:[-–—*+>▢□]+|\d{1,2}[.)](?=\s))\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// "1,5" bölünmesin
function splitByComma(line: string): string[] {
  const parts: string[] = [];
  let start = 0;
  for (let index = 0; index < line.length; index += 1) {
    if (line.charAt(index) !== ',') {
      continue;
    }
    const isDecimal = /\d/.test(line.charAt(index - 1)) && /\d/.test(line.charAt(index + 1));
    if (!isDecimal) {
      parts.push(line.slice(start, index));
      start = index + 1;
    }
  }
  parts.push(line.slice(start));
  return parts.map((part) => part.trim()).filter(Boolean);
}

interface Quantity {
  value: number;
  length: number;
}

function toNumber(text: string): number {
  return Number(text.replace(',', '.'));
}

function readQuantity(folded: string): Quantity | null {
  const mixed = /^(\d+)\s+(\d)\s*\/\s*(\d)/.exec(folded);
  if (mixed) {
    return { value: Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]), length: mixed[0].length };
  }
  const simple = /^(\d+)\s*\/\s*(\d+)/.exec(folded);
  if (simple && Number(simple[2]) !== 0) {
    return { value: Number(simple[1]) / Number(simple[2]), length: simple[0].length };
  }
  const unicode = /^(\d+)?\s*([½¼¾⅓⅔])/.exec(folded);
  if (unicode) {
    const fraction = FRACTIONS[unicode[2] ?? ''] ?? 0;
    return { value: Number(unicode[1] ?? 0) + fraction, length: unicode[0].length };
  }
  const plain = /^(\d+(?:[.,]\d+)?)(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?/.exec(folded);
  if (plain) {
    return { value: toNumber(plain[1] ?? '0'), length: plain[0].length };
  }
  for (const [word, value] of NUMBER_WORDS) {
    if (folded.startsWith(`${word} `)) {
      return { value, length: word.length };
    }
  }
  return null;
}

function readUnit(folded: string): { unit: string; length: number } | null {
  for (const [alias, unit] of UNIT_ALIASES) {
    if (folded.startsWith(alias) && !/[a-z0-9]/.test(folded.charAt(alias.length))) {
      const trailingDot = folded.charAt(alias.length) === '.' ? 1 : 0;
      return { unit, length: alias.length + trailingDot };
    }
  }
  return null;
}

function skipSpaces(text: string, from: number): number {
  let index = from;
  while (text.charAt(index) === ' ') {
    index += 1;
  }
  return index;
}

function isCountableFood(foldedName: string): boolean {
  return foldedName
    .split(/[^a-z]+/)
    .slice(0, 3)
    .some((word) => COUNTABLE_FOODS.has(word));
}

function parseItem(segment: string, inSection: boolean): NewIngredientInput | null {
  const folded = foldKeepLength(segment);
  const quantity = readQuantity(folded);
  let cursor = skipSpaces(folded, quantity?.length ?? 0);

  if (NOT_FOOD_START.test(folded.slice(cursor))) {
    return null;
  }
  const unit = quantity ? readUnit(folded.slice(cursor)) : null;
  if (unit) {
    cursor = skipSpaces(folded, cursor + unit.length);
  }

  const name = segment
    .slice(cursor)
    .replace(/^of\s+/i, '')
    .replace(/[.:!?]+$/, '')
    .trim();
  const foldedName = foldText(name);
  const words = foldedName.split(' ').length;

  if (!/[a-z]/.test(foldedName) || name.length > MAX_NAME_LENGTH || words > MAX_NAME_WORDS) {
    return null;
  }
  if (!unit) {
    const accepted = quantity
      ? isCountableFood(foldedName) || (inSection && words <= MAX_BARE_ITEM_WORDS)
      : inSection && words <= MAX_BARE_ITEM_WORDS && !/[.!?:]/.test(segment);
    if (!accepted) {
      return null;
    }
  }
  return {
    text: segment.replace(/[.,:!]+$/, '').trim(),
    name,
    quantity: quantity ? quantity.value : null,
    unit: unit?.unit ?? null,
    source: 'auto',
  };
}

function segmentsOf(line: string, isInlineList: boolean): string[] {
  const parts = splitByComma(line);
  const quantified = parts.filter((part) => readQuantity(foldKeepLength(part)) !== null).length;
  return isInlineList || quantified >= 2 ? parts : [line];
}

// Birimli satırlar her yerde, birimsizler sadece "Malzemeler" altında alınır.
export function extractIngredients(text: string): NewIngredientInput[] {
  const items: NewIngredientInput[] = [];
  const seen = new Set<string>();
  let inSection = false;

  for (const rawLine of text.split(LINE_BREAKS)) {
    let line = cleanLine(rawLine);
    if (!line) {
      continue;
    }
    let folded = foldKeepLength(line);
    let isInlineList = false;

    if (SECTION_END.test(folded)) {
      inSection = false;
      continue;
    }
    const header = SECTION_START.exec(folded);
    if (header) {
      inSection = true;
      line = line.slice(header[0].length).trim();
      if (!line) {
        continue;
      }
      folded = foldKeepLength(line);
      isInlineList = true;
    }
    if (folded.endsWith(':')) {
      continue;
    }

    for (const segment of segmentsOf(line, isInlineList)) {
      const item = parseItem(segment, inSection);
      const key = item ? foldText(item.text) : '';
      if (item && !seen.has(key)) {
        seen.add(key);
        items.push(item);
      }
    }
  }
  return items.slice(0, MAX_INGREDIENTS);
}

export function toIngredient(line: string): NewIngredientInput | null {
  const text = cleanLine(line);
  if (!text) {
    return null;
  }
  return parseItem(text, true) ?? { text, name: text, quantity: null, unit: null, source: 'auto' };
}
