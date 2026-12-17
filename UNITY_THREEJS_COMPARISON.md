# UNITY_THREEJS_COMPARISON — Unity ↔ Three.js karşılaştırması

Durum: 17 Aralık 2026. Faz 7 kapısının bu belgesi **ara durumdur**; performans ve gerçek cihaz bölümleri boştur ve boş bırakıldı (uydurma sayı yok).

## Özellik karşılaştırması (ayrıntı: `UNITY_WEB_FEATURE_PARITY.md`)
| Alan | Three.js (web) | Unity |
|---|---|---|
| Yürüme, mahalle/oda geçişi, araç, sohbet | var | var (kutu çarpışma sunucuda) |
| Market, envanter, banka (temel), hedefler | var | var |
| Vardiya işleri (market/kurye/berber/ofis/şantiye) | var | var |
| Eğitim (ders, sınav, belge) | var | var |
| Kalıcı meslek | ~110 meslek, görev akışı, terfi | **ilk sürüm**: başvuru, vardiya aç/kapat; görev/terfi/belgeli meslekler yok |
| Pasif çalışma | yok (yeni) | sunucuda var; Unity'de gösterge |
| Ortak görev, PvP arenası | yok (yeni) | ilk sürüm (panel) |
| Bina yükseltme | 0–3 | 0–5 (proje); görsel: ev 3 model, diğerleri yükseklik |
| Telefon uygulamaları (27) | var | yok (çoğu eksik) |
| Şirket, hükümet, seçim, polis/asker, emlak ticareti | var | yok |
| Premium mağaza, giriş/kayıt, karakter yaratma | var | yok (test girişi yalnız yerel) |

## Ölçüm (boş — yapılmadı)
Kare hızı, bellek, yükleme süresi, ısınma: her iki istemci için **ölçülmedi**.

## Görsel
Unity: Blender'dan gelen onaylı karakter/bina/araç modelleri, gün ışığı, onaylı sesler. Three.js: eski prosedürel görünüm (varsayılan karakterler yenilendi). Yan yana ekran görüntüsü karşılaştırması yapılmadı.

## Karar için eksikler (Faz 7 kapısı)
Gerçek cihaz ölçümü, güvenlik/ekonomi testleri, eksik ekranlar. Kapı raporu kullanıcıya Türkçe verilir ve onay beklenir; Three.js istemcisi o zamana dek kalır.
