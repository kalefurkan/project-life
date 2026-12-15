# Lisans politikası

## Kabul sırası
1. **CC0 / Public Domain** — Poly Haven, ambientCG, Kenney, KayKit (CC0 olanlar), MakeHuman asset'leri (CC0).
   - Quaternius artık kendi **Quaternius Asset License (QAL) v1.0** lisansını kullanıyor (ticari serbest, atıf yok, varlıkları asset olarak yeniden dağıtmak yasak; 15 Aralık 2026'da `quaternius.com/license.html` okundu). Bu yüzden 2. sıraya girer; her pakette kendi lisans metni okunur.
2. **Ticari kullanım ve dağıtımı açıkça serbest**, atıf istemeyen lisanslar (ör. MIT/Apache kod, "royalty-free, no attribution" ses paketleri — paket metni okunarak).
3. **CC-BY 4.0** (atıf zorunlu): yalnızca atıf `assetId` ile kayda geçirilip oyundaki "Emeği geçenler" ekranına ve `ASSET_LICENSES.md`'ye yazılırsa.
4. Blender ile özgün üretim (bu depo; lisans = proje sahibine ait).

## Reddedilenler
- NC (ticari olmayan), ND (türev yasak), editorial-only, "personal use", lisansı belirsiz veya sayfada yazmayan içerik.
- CC-BY-SA ve GPL **asset** içerikleri (oyunun tamamına yayılma riski). GPL **araçlar** (Blender, Sverchok, blender-mcp) kullanılabilir: ürettikleri çıktı GPL olmaz.
- Yapay zekâ modeli ağırlığı ticari kullanımı kısıtlıyorsa (ör. S-Lab, CC-BY-NC) o modelin çıktısı.
- Mixamo: Adobe hesabı ve Adobe şartları gerekir; animasyonlar oyun içinde kullanılabilir ama ham dosya olarak yeniden dağıtılamaz — yalnız kullanıcı onayıyla, oyun içine gömülü biçimde.
- Sketchfab / Fab / itch.io / OpenGameArt: asset asset farklı lisans; yalnızca tek tek CC0/CC-BY olanlar, sayfa kanıtıyla.

## Her dış asset için kayıt
`assets/licenses/<assetId>.json`:
```json
{"assetId":"prop_bench_park_a","sourceUrl":"https://polyhaven.com/a/painted_wooden_bench","author":"Poly Haven / <sanatçı>",
 "license":"CC0-1.0","licenseEvidence":"https://polyhaven.com/license (erişim 2026-12-07)","commercialUse":true,
 "attributionRequired":false,"acquiredOn":"2026-12-07","notes":"512 px WebP'ye indirildi"}
```
Ayrıca kök `ASSET_LICENSES.md` tablosuna bir satır. `registry.mjs` bu dosyayı okuyup `registry.json`'a taşır.

## Kontrol
- İndirmeden önce: kaynak sayfasındaki lisans satırını oku, sayfayı tarihle not al. Kullanıcıdan dosya adı, kaynak ve boyutla izin al.
- Toplu indirme yok; yalnız resmi API (Poly Haven Public API, ambientCG API) veya sayfadaki indirme bağlantısı.
- `project-life-license-auditor` skill'i: registry'de `commercialUse:false`, boş `licenseEvidence` veya `attributionRequired:true` olup atıf kaydı olmayan assetleri listeler; bunlar optimize/oyuna alma adımına geçemez.
