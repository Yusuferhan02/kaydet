import type { CategoryId } from '../../types/bookmark';

export type ScoredCategory = Exclude<CategoryId, 'other'>;

// [kelime, ağırlık]. Aksansız ve küçük harf yaz.
// * ile bitenler kelime başından eşleşir (ekler için).
export type Keyword = readonly [string, number];

export const KEYWORDS: Readonly<Record<ScoredCategory, readonly Keyword[]>> = {
  recipe: [
    ['tarif', 4], ['tarifi', 4], ['tarifler*', 4], ['tarifim*', 4], ['recipe*', 4],
    ['malzemeler*', 4], ['ingredients', 4], ['yapilisi', 3], ['hazirlanisi', 3], ['pisir*', 2],
    ['firinda', 2], ['airfryer', 2], ['corba*', 2], ['kek', 2], ['borek*', 2], ['makarna*', 2],
    ['kurabiye*', 2], ['salata*', 2], ['pasta', 2], ['tatlisi', 2], ['yemegi', 2],
    ['yemekler*', 2], ['sos', 1], ['yemek', 1], ['mutfak*', 1], ['lezzet*', 1], ['cooking', 2],
    ['cook', 1], ['bake', 2], ['baking', 2], ['dinner', 1], ['foodie', 1],
  ],
  place: [
    ['mekan*', 3], ['restoran*', 3], ['restaurant*', 3], ['kahveci*', 3], ['lokanta*', 3],
    ['gezilecek', 4], ['gidilecek', 3], ['gidilmesi', 3], ['kafe', 2], ['kafeler*', 2],
    ['cafe', 2], ['cafes', 2], ['coffee shop', 2], ['gezi', 2], ['gezisi', 2], ['gezilmesi', 3],
    ['rota*', 2], ['tatil*', 2], ['otel*', 2], ['hotel*', 2], ['muze*', 2], ['museum*', 2],
    ['plaj*', 2], ['travel', 2], ['visit', 2], ['hidden gem*', 3], ['meyhane*', 3],
    ['pastane*', 2], ['rooftop', 2], ['manzara*', 1], ['trip', 1], ['kamp alani', 2],
  ],
  product: [
    ['indirim*', 3], ['sepet*', 3], ['satin al*', 3], ['discount*', 3], ['fiyat*', 2],
    ['kampanya*', 2], ['kargo', 2], ['urun', 2], ['urunu', 2], ['urunler*', 2], ['magaza*', 2],
    ['price', 2], ['buy', 2], ['unboxing', 2], ['kutu acilimi', 2], ['istek listesi', 3],
    ['wishlist', 3], ['stokta', 2], ['shop', 1], ['sale', 1], ['deal', 1], ['siparis*', 1],
  ],
  watch_read: [
    ['film', 3], ['filmi', 3], ['filmler*', 3], ['fragman*', 3], ['dizi', 3], ['dizisi', 3],
    ['diziler*', 3], ['belgesel*', 3], ['podcast*', 3], ['makale*', 3], ['movie*', 3],
    ['trailer', 3], ['documentary', 3], ['article', 3], ['kitap*', 2], ['izle', 2],
    ['izleyin', 2], ['episode', 2], ['series', 2], ['watch', 2], ['long read', 3],
    ['roportaj*', 2], ['video', 1], ['bolum', 1], ['read', 1], ['blog', 1], ['haber', 1],
  ],
  education: [
    ['tutorial*', 4], ['egitim*', 3], ['kurs', 3], ['kursu', 3], ['kurslar*', 3], ['ogren*', 3],
    ['learn*', 3], ['course*', 3], ['lesson*', 3], ['programlama', 3], ['kodlama', 3],
    ['ders', 2], ['dersi', 2], ['dersler*', 2], ['how to', 2], ['sinav*', 2],
    ['universite*', 2], ['typescript', 2], ['javascript', 2], ['python', 2], ['rehber*', 1],
    ['guide', 1], ['nasil yapilir', 1], ['ipuclari', 1],
  ],
};

export const DOMAIN_RULES: ReadonlyArray<readonly [ScoredCategory, readonly string[]]> = [
  [
    'recipe',
    ['nefisyemektarifleri.com', 'yemek.com', 'lezzet.com.tr', 'allrecipes.com',
      'bbcgoodfood.com', 'seriouseats.com', 'tasty.co', 'cooking.nytimes.com'],
  ],
  [
    'place',
    ['tripadvisor.com', 'tripadvisor.com.tr', 'foursquare.com', 'booking.com', 'airbnb.com',
      'airbnb.com.tr', 'zomato.com'],
  ],
  [
    'product',
    ['trendyol.com', 'ty.gl', 'hepsiburada.com', 'n11.com', 'amazon.com', 'amazon.com.tr',
      'amazon.de', 'amazon.co.uk', 'amzn.to', 'amzn.eu', 'sahibinden.com', 'ciceksepeti.com',
      'etsy.com', 'aliexpress.com', 'ebay.com', 'temu.com', 'dolap.com', 'zara.com', 'ikea.com.tr',
      'vatanbilgisayar.com', 'mediamarkt.com.tr', 'teknosa.com', 'decathlon.com.tr'],
  ],
  [
    'watch_read',
    ['imdb.com', 'letterboxd.com', 'netflix.com', 'primevideo.com', 'disneyplus.com',
      'medium.com', 'substack.com', 'goodreads.com', 'twitch.tv', 'open.spotify.com',
      'podcasts.apple.com'],
  ],
  [
    'education',
    ['udemy.com', 'coursera.org', 'khanacademy.org', 'edx.org', 'btkakademi.gov.tr',
      'freecodecamp.org', 'developer.mozilla.org', 'wikipedia.org', 'stackoverflow.com'],
  ],
];
