# Sıradaki işler (güncel: 15 Aralık 2026)

## Senden gerekenler (Türkçe, adım adım)
1. ~~Unity Hub'ı kur~~ (yapıldı; Unity 6.3 LTS ve iOS desteği Unity CLI ile kuruldu, `~/.unity/bin/unity`). Android desteği için lisans onayı gerekir, istenirse eklenir. Eski talimat: unity.com/download adresinden "Unity Hub (macOS Apple Silicon)" indirip Uygulamalar'a sürükle. Aç, ücretsiz kişisel hesabınla giriş yap, lisansı (Personal) onayla. Sonra Hub'da "Installs → Install Editor → Unity 6 LTS" seç; modüllerden **iOS Build Support** ve **Android Build Support** (OpenJDK ve SDK ile) işaretle. Bunu ben yapamam (giriş ve lisans onayı sende olmalı).
2. ~~Git LFS~~ (kuruldu, repo için etkin) — eski not: büyük model dosyaları için gerekli. Terminalde `brew install git-lfs` yazıp çalıştırman yeterli (ücretsiz). İstersen ben de çalıştırabilirim, onay ver.

## Benim sıradaki işlerim (Unity kurulumu beklemeden)
- Faz 1: ortak veri sözleşmesi aracı (sunucu şemalarından otomatik TS+C# model), API sürümleme, dünya veri modeli kimlikleri.
- Faz 3 hazırlığı: Asset Art Bible taslağı, mevcut `.blend` üreticilerinin Unity için FBX çıktısı, bina ailesi (F2-01) ile birleştirme.
- Faz 4 hazırlığı: World Exporter (Three.js dünyasını JSON'a döker), koordinat dönüşüm testleri.
Unity Editor kurulunca: Faz 2 (proje, URP, karakter kontrolü) ve Colyseus bağlantı prototipi.
