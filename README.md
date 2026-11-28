# Kaydet

Sosyal medyada ve internette gördüğüm tarifleri, mekânları, ürünleri sonra bakarım diye kaydedip kaybetmemek için yaptığım uygulama. Her şey telefonda duruyor; üyelik, sunucu ya da aylık ücret yok.

## Neler yapıyor

- Başka bir uygulamada **Paylaş → Kaydet** deyince ya da bağlantıyı yapıştırınca ekliyor
- Kategoriyi internet olmadan tahmin ediyor (Türkçe ve İngilizce)
- Tarifte işaretlenebilir alışveriş listesi çıkarıyor, eksikleri WhatsApp'a gönderebiliyorsun
- Mekânda tek dokunuşla harita açılıyor
- Ürünlerde fiyat ve öncelik, izlenecek ve okunacaklarda not tutuluyor
- Arama, filtreler ve kaydırarak hızlı inceleme
- Yerel hatırlatmalar
- JSON yedek alma ve geri yükleme
- Koyu ve açık tema
- İstersen kendi Gemini anahtarınla daha ayrıntılı analiz (gerçek anahtarla henüz denemedim)

## Kullanılanlar

Expo SDK 58, React Native, TypeScript, Expo Router, NativeWind, Zustand, expo-sqlite, Reanimated, @gorhom/bottom-sheet, FlashList.

## Çalıştırma

```bash
npm install
npx expo run:android
```

Paylaş menüsü native kod gerektirdiği için Expo Go'da çalışmaz.

```bash
npm test
npm run typecheck
```

### Windows notu

Proje uzun bir klasör yolundaysa Android derlemesi Windows'un 260 karakter sınırına takılabiliyor. Projeyi `C:\kb` gibi kısa bir yola alıp CMake 3.31.6 kullanınca sorun çözüldü (`LongPathsEnabled` açık olmalı).

Kopya üzerinden derlerken Gradle bazen eski JavaScript paketini kullanıyor. Kod değiştiyse önce:

```powershell
.\gradlew.bat app:createBundleReleaseJsAndAssets --rerun
```

## Klasörler

```
app/             ekranlar
src/components/  arayüz parçaları
src/db/          SQLite şeması ve sorgular
src/services/    bağlantı bilgisi, sınıflandırma, hatırlatma, yedek
src/store/       Zustand
src/theme/       renkler
tests/           birim testleri
```

## Bilmen gerekenler

- Instagram bağlantı önizlemesi vermiyor, TikTok da denediğim örneklerde vermedi. Bu durumda paylaşılan açıklama metni kullanılıyor.
- Bazı siteler otomatik istekleri engelliyor.
- Android'de hatırlatmalar tam saatinde gelmeyebilir. Kesin alarm izni istemiyorum.
- Gemini analizi açılırsa bağlantı, başlık, açıklama ve paylaşılan metin Google'a gönderilir. Notlar gönderilmez.
- Android emülatöründe denendi. Gerçek telefonda ve iOS'ta henüz denenmedi.

## Yapılacaklar

- Uygulama simgesi ve açılış görseli (şu an Expo'nun varsayılanları)
- Kompakt listede bazı uzun başlıkların altında fazladan boşluk kalıyor
