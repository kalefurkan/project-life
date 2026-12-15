# Mobil uygulama ve performans (§43)

## Grafik ayarları
Ayarlar → Grafik: kalite (Otomatik, Düşük, Orta, Yüksek) ve kare hızı (30 / 60). Telefon ve tabletlerde varsayılan 30 FPS ve Otomatik (= Orta), bilgisayarda 60 FPS ve Otomatik (= Yüksek). Seçim cihazda (`localStorage`) tutulur.

| Düzey | En çok çözünürlük çarpanı | Gölge haritası | Gölge yenileme | Kenar yumuşatma |
|---|---|---|---|---|
| Düşük | 1,0 | 512 | 0,15 sn | Kapalı |
| Orta | 1,25 | 1024 | 0,066 sn | Açık |
| Yüksek | 1,5 | 2048 | 0,033 sn | Açık |

Dinamik çözünürlük: kare süresi hedefin 1,3 katını aşarsa çözünürlük %18 düşer (en az 0,75); dört saniye rahat kalırsa %10 yükselir. Tek dinamik ışık güneştir; gölge yalnız güneşten gelir.

Önceden vardı (§29): bina ve prop geometrilerinin malzeme başına birleştirilmesi, kare başına çağrı ve üçgen bütçesi (`tests/budget.spec.ts`), meshopt sıkıştırması, WebP dokular, ilk indirme bütçesi, servis çalışanı önbelleği, karakter modellerinin geç yüklenmesi.

## Uygulama kabuğu (Capacitor)
`apps/game-client/capacitor.config.json` hazır; **paketler kurulmadı** (npm kayıt sunucusuna bu makineden ulaşılamadı). `src/platform.ts` paket gerektirmez: yerel kabuk eklentileri `window.Capacitor.Plugins` altında verir, tarayıcıda her şey etkisizdir.

Kurulum (ağı olan bir makinede):

```bash
corepack pnpm --filter @life/game-client add @capacitor/core @capacitor/app @capacitor/network @capacitor/push-notifications @capacitor/status-bar
corepack pnpm --filter @life/game-client add -D @capacitor/cli @capacitor/ios @capacitor/android
cd apps/game-client && corepack pnpm exec cap add ios && corepack pnpm exec cap add android
corepack pnpm build && corepack pnpm exec cap sync
```

`appId` (`com.projectlife.game`) geçicidir; mağaza kaydından önce kesinleşmelidir.

- Güvenli alan: sayfa `viewport-fit=cover` ve `env(safe-area-inset-*)` kullanır; durum çubuğu eklentisi sayfayı altına çizer.
- Yaşam döngüsü: uygulama arka plana geçince çizim durur (`life-background`), dönünce saat atlamadan sürer (`life-foreground`).
- Bağlantı kurtarma: oda kopunca artan gecikmeyle yeniden bağlanır; uygulama öne gelince ya da ağ dönünce beklemeden dener.
- Push: `registerPush` izin ister, cihaz jetonunu `POST /api/push/token` ile kaydeder (`push_tokens`). Sunucu henüz bildirim göndermez; APNs/FCM anahtarları gerekir (gizli, `.env`).
- Satın alma: `native-purchase.ts` mağaza eklentisini `Purchases` adıyla bekler ve makbuzu `/api/premium/purchase`'a gönderir. Mağaza hesapları ve ürün kimlikleri olmadan eklenti yoktur, mağaza kapalı kalır.

## Ölçüm
`tests/graphics.spec.ts`: her düzey ve kare hızı için ölçülen kare/sn, çağrı, üçgen, çözünürlük, gölge boyutu; arka plan ve ön plana geçişte çizimin durup sürmesi. Ölçüm başsız Chrome'da yazılım çizimiyle alınır: **kare hızı sınırlayıcının çalıştığını gösterir, gerçek cihazın akıcılığını göstermez.** Fiziksel orta segment iOS/Android cihazlarda ölçüm yapılmadı.
