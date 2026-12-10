# Wingfoil Antrenman

Wingfoil sporcularının antrenman günlerini ve sürelerini tutan, **tamamen offline** çalışan mobil uygulama (Expo / React Native + TypeScript). Garmin verisi .FIT dosyasından içe aktarılır, online Garmin senkronizasyonu için iskelet hazır.

## Kurulum (Windows)

1. Node.js LTS kurulu olmalı (`node -v` ile kontrol et).
2. Bu klasörde `setup.bat` dosyasına çift tıkla (ya da terminalde çalıştır). Expo'nun güncel sürümünü ve uyumlu paketleri kurar.
3. `npx expo start` → telefonda **Expo Go** ile QR kodu okut.

## Özellikler (v0.1)

- Sporcu ekleme / silme (listede uzun bas)
- Antrenman kaydı: tarih (Bugün/Dün kısayolları), saat + dakika, not
- Sporcu özeti: toplam süre, antrenman günü sayısı, son 30 gün, bu ay
- Garmin .FIT içe aktarma: süre, mesafe, ort./maks. hız (knot), nabız, kalori
  - Aynı gün elle girilmiş antrenmana eklenebilir ya da yeni kayıt olur
  - Aynı aktivite iki kez içe aktarılamaz
- Tüm veri cihazda, SQLite'ta (`wingfoil.db`)

## Dosya yapısı

```
App.tsx                      basit ekran yığını (stack) navigasyonu
src/db.ts                    SQLite şema + sorgular
src/fit.ts                   bağımlılıksız FIT okuyucu (session mesajı)
src/garmin.ts                online Garmin senkron iskeleti (henüz kapalı)
src/screens/*                Sporcular, Sporcu detayı, Antrenman formu, FIT içe aktarma
src/ui.tsx, src/util.ts      ortak bileşenler, tarih/süre biçimleri
```

## Sıradaki adımlar

- Garmin Connect Developer Program "Starter" başvurusu → onay gelince `src/garmin.ts` + küçük backend (ör. Supabase Edge Function) ile push verisini alma
- Haftalık/aylık grafik, CSV dışa aktarma, yedekleme
