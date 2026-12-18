# Ayrıntılı eşitlik planı: UNITY_WEB_FEATURE_PARITY.md (17 Aralık 2026)

## Güncel durum (17 Aralık 2026, akşam)
Faz 6 ilk sürümleri tamam: 5 seviyeli bina yükseltme projesi, kalıcı meslek (ilk sürüm) + pasif çalışma, ortak görev, PvP arenası. Eksik zorunlu dokümanlar yazıldı. **18 Aralık:** görev/mini oyun akışı, terfi ve belgeli meslek listesi Unity'de. **Sıradaki:** adım 1'in kalanı (beceriler/profil), sonra adım 2 (mülk: satın alma/kira/ev içi), telefon kabuğu, banka tamamlama. Açık Faz 6 notları: modüler gerçek katlar, bina projesine emek/malzeme katkısı, arena odası ve ödül çiftliği sınırı.

# Öncelik (17 Aralık 2026, kullanıcı kararı): tarayıcı sürümüyle aynı seviye
iPhone derlemesi ondan sonra. Unity'de var: sohbet, envanter, market, banka, görevler, vardiya (5 küçük meslek), eğitim, harita, ayarlar, araç kiralama, sürüş, mahalle geçişi.
Web'de olup Unity'de OLMAYAN ekranlar (`apps/game-client/src`), önerilen sıra:
1. Meslek/iş sistemi (`work.tsx`, `career.tsx`, `skills.tsx`, `profile.tsx`): işe başvuru, vardiya, görev (mini oyunlar), terfi, beceriler, profil.
2. Mülk ve ev (`property.tsx`, `home-editor.tsx`): satın alma, kira, geliştirme, ev içi mobilya yerleşimi, misafir.
3. Telefon ve sosyal (`phone.tsx`, `friends.tsx`, `contracts-panel.tsx`): telefon uygulamaları, arkadaşlar, sözleşmeler.
4. Şirket ve ekonomi (`company.tsx`, `business.tsx`, `supply.tsx`, `finance.tsx`, `treasury.tsx`): şirket kurma/yönetme, tedarik, finans.
5. Araç garajı (`garage-panel.tsx`): kendi aracını alma, yakıt, servis.
6. Şantiye/inşaat sahibi tarafı (`construction-site.tsx`).
7. Devlet (`government.tsx`, `elections.tsx`, `parties.tsx`, `public-administration.tsx`): seçim, parti, kamu yönetimi.
8. Polis ve askerlik (`police.tsx`, `military.tsx`).
9. Hesap ve ayarlar (`account.tsx`, `graphics-settings.tsx`, `sound-settings.tsx`): kayıt/giriş ekranı, ayar ayrıntıları.

# Sıradaki işler (güncel: 17 Aralık 2026)

## Unity: onaylı tasarım aktarımından sonra kalanlar
1. ~~Dokunarak yürüme ve sürme~~ (sol alt başparmak çubuğu eklendi, testli). Kalan: gerçek iPhone'da deneme ve ölçüm.
2. ~~Ayarlar (ses kısma), harita ve emeği geçenler ekranı~~ — yapıldı (17 Ara 2026): menüde Harita ve Ayarlar; ses %10 adımlarla ve sessiz, değer saklanır; emeği geçenler CC BY atfını içerir. Ayarlar'da henüz yok: grafik kalitesi, dil.
3. ~~Kutu yapılar~~ — 35 tür modele çevrildi (17 Ara 2026: ilk 15 + uçak, pervaneli uçak, helikopter, bagaj arabası, kontrol kulesi, hangar, tanker, yük gemisi, tersane gövdesi, saç levha yığını, maden kulesi, konveyör, cüruf yığını, baraj duvarı, santral, trafo merkezi, ağlar, ağıl, uzun peron, stadyum). Bilinen sınır: gerçek telefonda performans ölçülmedi; hangar/baraj çok yalın.
3b. ~~Meslekler~~ — Unity'de berber, ofis ve fiyat kontrolü sunucuyla oynanıp ücret alındı (17 Ara 2026). Kurye ve şantiye de yetişkin karakterle (sürücü belgesi ve iş güvenliği sertifikalı, özel test veritabanında) baştan sona denendi ve ücret alındı; gerçek oyunda bu belgeler eğitimle alınır; Unity'de artık "Eğitim" paneliyle alınabiliyor (aşağıda).
4. ~~Parsel durumu ve şantiye aşamaları~~ — yapıldı (17 Ara 2026): dünya dosyasında arsalar sunucu kimliğini taşır, Unity `/api/construction/plots` ile okur; şantiye ekipmanı aşamayla büyür, teslimden sonra bitmiş yapı görünür. Kalan: evin geliştirme düzeyine göre `ev_home_*` modelleri (oyuncunun kendi evi için kimlikli veri gerekir). Yapı bitince müstakil ev, sahibinin geliştirme seviyesine göre görünür: 0 başlangıç, 1-2 yenilenmiş, 3 bitmiş (`ev_home_*`; sunucu halka açık arsa listesine `development` ekledi). Kapsam: yalnız büyüme bölgelerindeki arsalar; mahalle evleri soyut stok olduğu için dünya binasına bağlı değil.
5. Modeli olmayan yapılar için yeni tasarım (liste `docs/design/UNITY_MAPPING.md`). ~~Karakter seçenekleri~~ yapıldı (17 Ara 2026): saç stilleri, sakal, gözlük, şapka, çanta, aksesuar, boy ve vücut. Göz rengi (5 seçenek, iki bedende) ve yüz şekli (kafa ölçeği: oval/yuvarlak/köşeli) de yansıyor. Kalan: görünüm (yumuşak/belirgin) yansımıyor; çocuk/genç ölçeği yok (oyuncular 16 yaş ve üstü, yaş odaya gönderilmiyor); yüz şekli yalnız kafa ölçeğiyle yaklaşık; etkileşim sırasında şapka gizleme yok.

# Önceki liste (15 Aralık 2026)

## Senden gerekenler (Türkçe, adım adım)
1. ~~Unity Hub'ı kur~~ (yapıldı; Unity 6.3 LTS ve iOS desteği Unity CLI ile kuruldu, `~/.unity/bin/unity`). Android desteği için lisans onayı gerekir, istenirse eklenir. Eski talimat: unity.com/download adresinden "Unity Hub (macOS Apple Silicon)" indirip Uygulamalar'a sürükle. Aç, ücretsiz kişisel hesabınla giriş yap, lisansı (Personal) onayla. Sonra Hub'da "Installs → Install Editor → Unity 6 LTS" seç; modüllerden **iOS Build Support** ve **Android Build Support** (OpenJDK ve SDK ile) işaretle. Bunu ben yapamam (giriş ve lisans onayı sende olmalı).
2. ~~Git LFS~~ (kuruldu, repo için etkin) — eski not: büyük model dosyaları için gerekli. Terminalde `brew install git-lfs` yazıp çalıştırman yeterli (ücretsiz). İstersen ben de çalıştırabilirim, onay ver.

## Benim sıradaki işlerim (Unity kurulumu beklemeden)
- Faz 1: ortak veri sözleşmesi aracı (sunucu şemalarından otomatik TS+C# model), API sürümleme, dünya veri modeli kimlikleri.
- Faz 3 hazırlığı: Asset Art Bible taslağı, mevcut `.blend` üreticilerinin Unity için FBX çıktısı, bina ailesi (F2-01) ile birleştirme.
- Faz 4 hazırlığı: World Exporter (Three.js dünyasını JSON'a döker), koordinat dönüşüm testleri.
Unity Editor kurulunca: Faz 2 (proje, URP, karakter kontrolü) ve Colyseus bağlantı prototipi.
