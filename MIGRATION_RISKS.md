# MIGRATION_RISKS — geçiş riskleri

Durum: 17 Aralık 2026.

| # | Risk | Etki | Önlem / durum |
|---|---|---|---|
| 1 | Unity'de özellik eşitliği çok büyük (27 telefon uygulaması, ~110 meslek, şirket, hükümet…) | Haftalarca iş; Faz 7'ye geç varılır | Eşitlik planı sıralı; her adım testli (`UNITY_WEB_FEATURE_PARITY.md`) |
| 2 | Gerçek cihaz performansı bilinmiyor | Mobilde oynanamaz olabilir | Önce eşitlik, sonra iPhone ölçümü; kalite profilleri |
| 3 | Kural çoğalması (TS ve C#) | Tutarsız ekonomi | Üretilen modeller + dışa aktarılan config; sunucu tek yetki |
| 4 | Kayıt hız sınırı testleri yavaşlatıyor | Test süresi | Gruplar, her grupta yeni sunucu |
| 5 | Ekonomi bozulması (pasif çalışma, ortak görev, arena ödülü) | Enflasyon | Ödüller küçük (pasif %25, ortak ₺10, arena ₺15), günlük/süreli sınır; `ECONOMY_AUDIT.md` ile yeniden bakılmalı |
| 6 | PvP kötüye kullanımı (iki hesapla ödül çiftliği) | Hazineden para akışı | Arena ödülü ₺15, her maç sonrası 3 dk dinlenme (kaybedene); **eşleşme başına tekrar sınırı yok** — açık risk, denge turunda ele alınmalı |
| 7 | Bina yükseltme: katkı yalnız para; sahip dışı katkı sahibe değer verir | Sosyal/ekonomik sömürü | Katkı geri alınamaz ve açıkça gösteriliyor; emek/malzeme ve pay kuralı yok (açık) |
| 8 | Steam hedefi | Ek iş: Steamworks hesabı, ödeme, lisans, fare/klavye/gamepad arayüzü | Kullanıcı hesabı/ücreti; Unity zaten Windows/macOS hedefli |
| 9 | Gerçek 3B arena odası, modüler katlı bina yok | V2.1 kapsamı kısmen karşılanıyor | `BUILDING_EVOLUTION_SYSTEM.md`, `UNITY_WEB_FEATURE_PARITY.md` açık listeleri |
| 10 | Three.js istemcisi ile Unity'nin aynı odada davranışı | Birbirini görememe | `MULTIPLAYER_COMPATIBILITY.md` açık maddeleri |
| 11 | `arena.ts` yalnız bireysel PvP; ülke savaşı (sezon, özel bölge, katkı puanı, tarafsız bölge kontrolü) ve organizasyon savaşı yok | V2.1 savaş maddeleri büyük ölçüde açık | `DECISION_LOG.md`'deki katkı puanı kararı; önce ülke ve sezon sistemi |
