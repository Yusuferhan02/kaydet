
export const PROVINCES: readonly string[] = [
  'Adana', 'Adıyaman', 'Afyonkarahisar', 'Ağrı', 'Aksaray', 'Amasya', 'Ankara', 'Antalya',
  'Ardahan', 'Artvin', 'Aydın', 'Balıkesir', 'Bartın', 'Batman', 'Bayburt', 'Bilecik', 'Bingöl',
  'Bitlis', 'Bolu', 'Burdur', 'Bursa', 'Çanakkale', 'Çankırı', 'Çorum', 'Denizli', 'Diyarbakır',
  'Düzce', 'Edirne', 'Elazığ', 'Erzincan', 'Erzurum', 'Eskişehir', 'Gaziantep', 'Giresun',
  'Gümüşhane', 'Hakkari', 'Hatay', 'Iğdır', 'Isparta', 'İstanbul', 'İzmir', 'Kahramanmaraş',
  'Karabük', 'Karaman', 'Kars', 'Kastamonu', 'Kayseri', 'Kilis', 'Kırıkkale', 'Kırklareli',
  'Kırşehir', 'Kocaeli', 'Konya', 'Kütahya', 'Malatya', 'Manisa', 'Mardin', 'Mersin', 'Muğla',
  'Muş', 'Nevşehir', 'Niğde', 'Ordu', 'Osmaniye', 'Rize', 'Sakarya', 'Samsun', 'Siirt', 'Sinop',
  'Sivas', 'Şanlıurfa', 'Şırnak', 'Tekirdağ', 'Tokat', 'Trabzon', 'Tunceli', 'Uşak', 'Van',
  'Yalova', 'Yozgat', 'Zonguldak',
];

export const DISTRICTS_BY_CITY: Readonly<Record<string, readonly string[]>> = {
  İstanbul: [
    'Adalar', 'Arnavutköy', 'Ataşehir', 'Avcılar', 'Bağcılar', 'Bahçelievler', 'Bakırköy',
    'Balat', 'Başakşehir', 'Bayrampaşa', 'Bebek', 'Beşiktaş', 'Beykoz', 'Beylikdüzü', 'Beyoğlu',
    'Büyükçekmece', 'Büyükada', 'Caddebostan', 'Cihangir', 'Çatalca', 'Çekmeköy', 'Çengelköy',
    'Eminönü', 'Esenler', 'Esenyurt', 'Etiler', 'Eyüpsultan', 'Fatih', 'Fener', 'Gaziosmanpaşa',
    'Güngören', 'Kadıköy', 'Kağıthane', 'Karaköy', 'Kartal', 'Kuruçeşme', 'Kuzguncuk',
    'Küçükçekmece', 'Levent', 'Maltepe', 'Maslak', 'Moda', 'Nişantaşı', 'Ortaköy', 'Pendik',
    'Sancaktepe', 'Sarıyer', 'Silivri', 'Sultanahmet', 'Sultanbeyli', 'Sultangazi', 'Şile',
    'Şişli', 'Taksim', 'Tarabya', 'Tuzla', 'Ümraniye', 'Üsküdar', 'Yeniköy', 'Zeytinburnu',
  ],
  Ankara: ['Çankaya', 'Kızılay', 'Keçiören', 'Yenimahalle', 'Beypazarı', 'Tunalı', 'Mamak'],
  İzmir: [
    'Alsancak', 'Bornova', 'Buca', 'Karşıyaka', 'Konak', 'Çeşme', 'Alaçatı', 'Urla', 'Foça',
    'Seferihisar', 'Sığacık', 'Selçuk', 'Şirince', 'Bostanlı', 'Kordon', 'Tire',
  ],
  Antalya: ['Kaş', 'Kalkan', 'Alanya', 'Side', 'Kemer', 'Olympos', 'Çıralı', 'Kaleiçi', 'Lara'],
  Muğla: ['Bodrum', 'Fethiye', 'Marmaris', 'Datça', 'Göcek', 'Akyaka', 'Ölüdeniz', 'Gümüşlük'],
  Nevşehir: ['Göreme', 'Ürgüp', 'Uçhisar', 'Avanos', 'Kapadokya'],
  Bursa: ['Nilüfer', 'Mudanya', 'Cumalıkızık', 'Uludağ'],
  Eskişehir: ['Odunpazarı'],
  Balıkesir: ['Ayvalık', 'Cunda', 'Edremit'],
  Çanakkale: ['Bozcaada', 'Gökçeada', 'Assos'],
  Sakarya: ['Sapanca'],
  Trabzon: ['Uzungöl'],
  Rize: ['Ayder', 'Çamlıhemşin'],
  Karabük: ['Safranbolu'],
};

// [gösterilen ad, aranan yazılışlar]
export const WORLD_CITIES: ReadonlyArray<readonly [string, readonly string[]]> = [
  ['Londra', ['londra', 'london']],
  ['Paris', ['paris']],
  ['Roma', ['roma', 'rome']],
  ['Milano', ['milano', 'milan']],
  ['Venedik', ['venedik', 'venice', 'venezia']],
  ['Floransa', ['floransa', 'florence']],
  ['Barselona', ['barselona', 'barcelona']],
  ['Madrid', ['madrid']],
  ['Lizbon', ['lizbon', 'lisbon', 'lisboa']],
  ['Porto', ['porto']],
  ['Amsterdam', ['amsterdam']],
  ['Berlin', ['berlin']],
  ['Münih', ['munih', 'munich']],
  ['Viyana', ['viyana', 'vienna']],
  ['Prag', ['prag', 'prague']],
  ['Budapeşte', ['budapeste', 'budapest']],
  ['Atina', ['atina', 'athens']],
  ['Selanik', ['selanik', 'thessaloniki']],
  ['Saraybosna', ['saraybosna', 'sarajevo']],
  ['Belgrad', ['belgrad', 'belgrade']],
  ['Üsküp', ['uskup', 'skopje']],
  ['Bakü', ['baku']],
  ['Tiflis', ['tiflis', 'tbilisi']],
  ['Batum', ['batum', 'batumi']],
  ['Dubai', ['dubai']],
  ['New York', ['new york']],
  ['Tokyo', ['tokyo']],
  ['Kyoto', ['kyoto']],
  ['Seul', ['seul', 'seoul']],
  ['Bangkok', ['bangkok']],
  ['Bali', ['bali']],
];

// Başka anlamı da olan adlar. Konum iğnesi ya da ek lazım ("Van'da").
export const AMBIGUOUS_NAMES: ReadonlySet<string> = new Set([
  'agri', 'aydin', 'batman', 'bebek', 'fatih', 'fener', 'kartal', 'kas', 'kalkan', 'kemer',
  'konak', 'kordon', 'lara', 'levent', 'mamak', 'moda', 'mus', 'ordu', 'rize', 'side', 'selcuk',
  'taksim', 'tire', 'tokat', 'usak', 'van', 'sakarya', 'roma', 'porto', 'bali',
]);
