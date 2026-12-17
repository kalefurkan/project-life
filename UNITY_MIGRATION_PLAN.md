# Unity + Blender hibrit mimari geçişi (V2.1) — kalıcı özet ve plan

Kaynak: kullanıcının 15 Aralık 2026 tarihli "Master Development Prompt V2.1" mesajı. Tam metin sohbetteydi; bu dosya onun **bağlayıcı kurallarının** özetidir. V2.1 teknik mimaride önceliklidir; V2 (`Project_Life_Master_Development_Prompt.md`) ve 48 karar aynen geçerli. Hiçbir oyun özelliği kaldırılmaz.

## Bağlayıcı kurallar
- Mevcut sistemi silme/baştan yazma yok; veritabanı sıfırlanmaz; Three.js web istemcisi Unity prototipi onaylanana ve kullanıcı izin verene kadar **kalır**. Yeni büyük, geri dönüşü zor Three.js geliştirmesi yapılmaz.
- Backend (Node/TS, Fastify, Colyseus, PostgreSQL) korunur; Unity mevcut backend'e bağlanır. Colyseus–Unity uyumu **gerçek prototiple** doğrulanır, dokümana güvenilmez. Yetersizse alternatif ancak ölçümle.
- Tek hesap, tek karakter, tek dünya, tek ekonomi. Sunucu otoriter; istemciye ekonomik yetki yok; çift ödül/çoğaltma önlenir.
- Oyun kuralı iki yerde (TS ve C#) ayrı yazılmaz: ortak veri sözleşmeleri (OpenAPI/JSON Schema/Colyseus şeması → otomatik TS+C# model), API sürümleme, uyumluluk testleri.
- Unity: LTS (Unity 6 önce), C#, URP (HDRP yok), Input System, Cinemachine, NavMesh, Addressables, Prefab Variants, additive sahne yükleme. Her paket gerçek ihtiyaçla; DOTS/Burst ancak ölçümle.
- Dünya: Dünya>Ülke>Şehir>Mahalle>Bölge>Parsel>Bina>İç mekân, kalıcı kimlikler; Unity sahnesi tek kaynak değil; **World Exporter + Unity Importer** (elle çizim yok); eksen/ölçek/dönüş farkı belgelenir ve test edilir; bölgesel yükleme, iç mekân ayrı sahne.
- Blender Asset Factory: gerçek, özgün modeller (.blend + Unity modeli + web GLB, LOD, collider, önizleme, manifest, lisans). Küp/silindir yer tutucu "tamam" sayılmaz. Unity ve web **aynı .blend kaynağından**. Önce küçük kalite örneği + Asset Art Bible, sonra çoğaltma. Uzun vadeli hedef ~5400 özgün içerik (renk değiştirerek şişirme yok).
- Gelişen binalar fiziksel (5 seviyeli model değerlendirilir), mülkiyet kimliği korunur, büyük yükseltme multiplayer proje.
- Mobil performans baştan: kalite profilleri, LOD, Addressables, hedef 30 FPS (güçlü cihazda 60), **gerçek cihazda** ölçüm; Editor FPS'i başarı sayılmaz.
- Ölçülmeyeni gerçek sonuç gibi raporlama; Unity/Three.js karşılaştırması adil ve ölçülü.
- Kullanıcıya sorular Türkçe, teknik terimsiz, oyuncu deneyimi üzerinden; 48 karar tekrar sorulmaz. Lisans kabulü, ücretli satın alma, hesap girişi, yönetici şifresi gerektiren işlemler izinsiz yapılmaz.
- Mevcut istemcinin kaldırılması / büyük yeniden yazım için onay şart.

## Fazlar (V2.1 bölüm 23)
0 güvenceye alma (bu dosya + denetim, dal `unity-migration`) → 1 ortak mimari (sözleşmeler, dünya veri modeli) → 2 Unity temeli → 3 Asset Factory → 4 harita prototipi (World Exporter) → 5 multiplayer entegrasyonu → 6 dikey oynanış prototipi → 7 mimari doğrulama (kullanıcıya rapor, onay) → 8 30 mahalle aktarımı → 9 V2 geliştirmelerine devam → 10 büyük asset üretimi → 11 kapalı beta.

## Durum (17 Aralık 2026)
Faz 0–5 yapıldı; Faz 6 ilk sürümlerle tamam (aktif iş, pasif çalışma, ortak görev, araç, 5 seviyeli bina yükseltme, PvP arenası). Faz 7 kapısı başlamadı: önce tarayıcı sürümüyle özellik eşitliği (`UNITY_WEB_FEATURE_PARITY.md`), sonra gerçek cihaz ölçümü. Özet: `DEVELOPMENT_PROGRESS.md`; kararlar: `DECISION_LOG.md`; riskler: `MIGRATION_RISKS.md`. Sıradaki işler `NEXT_TASKS.md`'de.
