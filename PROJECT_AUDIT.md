# Proje denetimi — V2 başlangıç taban çizgisi (15 Aralık 2026)

Bu belge V2 ana prompt'un Faz 0 denetimidir. Sayılar komutla ölçüldü; ölçülmeyen yer "ölçülmedi" yazar.

## Depo
- Dal `main`, 187 commit, çalışma ağacı temiz (izlenmeyen: `.agents/`, `.claude/launch.json`, `.codex/`, `before/`; hiçbiri commit edilmez).
- Teknoloji (kurulu olan): pnpm monorepo; istemci Three.js + Vite + React; sunucu Fastify + Colyseus + PostgreSQL; testler Vitest ve Playwright. Redis, Rapier, Zustand, Capacitor kurulu değil veya kullanılmıyor (ARCHITECTURE.md karar kaydı). V2 gereği yeniden yazım yok.
- Migration: 091 dosya, eklemeli. Test veritabanı `project_life_test` (Docker, 127.0.0.1:55433).

## Testler (taban çizgisi)
- Vitest (`tests/*.test.ts`, 45 dosya): 233 geçti, 1 düştü. Düşen: `property.test.ts` "owners sell to players…" 42 kuruşluk fark; test tek başına iki kez geçti, tam koşuda paylaşılan veritabanı yüzünden dalgalanıyor (vergi oranı/gün sınırı). Bilinen dalgalanma, yeni hata değil.
- Playwright: 15 Aralık tam koşu iki parçada yapıldı (bkz. docs/ACCEPTANCE.md); açık uygulama hatası yok. `homes` testi yük altında kaybolan tıklama yüzünden dalgalanıyordu, düzeltildi (c236564). `education` ve `friends` bir koşuda düştü, tek başına geçti.
- Görsel denetim: 40 mahalle + 35 oda gezildi, hata yok (docs/ACCEPTANCE.md).

## Asset durumu
- `assets/registry/registry.json`: 256 kayıt (59 bina, 58 iç mekân, 76 iş odası, 24 araç, 19 doğa, 4 karakter...). Blender 5.3.0 kurulu (`/opt/homebrew/bin/blender`), üreticiler `tools/generators/*.py`, boru hattı `tools/asset-pipeline`.
- Oyundaki dünyanın büyük kısmı hâlâ kodla (`art/kit.ts`) üretiliyor; kayıt defterindeki GLB'ler tümüyle oyuna bağlı değil. Bina seviyelerinin 3D siluet farkı yok.

## En kritik riskler (öncelik sırasıyla)
1. **Karar çelişkileri (yaş):** karakter yılı bugün 24 gerçek saat, yeni karar 14 gerçek gün; çevrim dışı yaşlanma duraklaması yok. Yaşa bağlı kapılar (18 yaş, 60 emeklilik) bu hıza göre ayarlı. → F1-01.
2. **Genel sözleşme/emanet motoru yok:** oyuncu sözleşmeleri parça parça (inşaat, ihale, şirket anlaşması). → F1-05.
3. **Sezon, Legacy, yeni nesil yok:** 1.0 kapısı için gerekli (V2 bölüm 18). → Faz 2.
4. **Ulusal makam süresi ve ardışık dönem sınırı kodda doğrulanamadı.** → F1-04.
5. **Ekonomi ölçümü sentetik ajanla yapılmadı** (1/10/…/5000). → F1-03.
6. **Gerçek cihaz testi yok** (mobil performans yalnızca tarayıcı emülasyonu). Test eksikliği olarak kayıtlı.
7. Üretim yayını, ücretli hizmet, gerçek ödeme: hiçbiri yapılmadı; ayrı onay gerekir.

## Güvenlik
Mevcut: sunucu otoritesi (para, mülk, hareket), istek sınırı, oturum, CSRF başlığı, kayıt sınırı, rapor/engel. Bu oturumda ayrıca denetim yapılmadı; SECURITY.md ve `docs` içindeki önceki denetim geçerli. V2 gereği yeni bir güvenlik denetimi Faz 1 sonunda yapılacak (F1-09).
