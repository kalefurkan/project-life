# Yerel geliştirme altyapısı

Migration'lar `pnpm db:migrate` ile uygulanır: her dosya bir kez, ad sırasıyla, `schema_migrations` kaydıyla aynı işlem içinde çalışır. İkinci çalıştırma hiçbir şey yapmaz.

```sh
cp .env.example .env
docker compose up -d --wait
pnpm db:migrate
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life < infrastructure/seed-dev.sql
pnpm db:seed
pnpm dev:server
```

Bu araçtan önce elle doldurulmuş bir veritabanında bir kez, en son uyguladığın dosya belirtilir; yalnız sonrakiler çalışır:

```sh
pnpm db:migrate --baseline=076_dosya_adi.sql
```

`pnpm db:seed` demo dünyayı ekler (üç karakter, iki şirket, stok, fiyat, ilan, araç). Yalnız eksik olanı ekler; `NODE_ENV=production` iken ya da veritabanı bu makinede değilken çalışmaz. Parola her koşuda üretilip ekrana yazılır (`DEMO_PASSWORD` ile verilebilir). Üretimde seed çalıştırılmaz; yalnız `db:migrate` kullanılır.

PostgreSQL ve Redis portları geliştirme makinesinin loopback adresine bağlanır. Seed geliştirme içindir. İstemciyi derlemek için `pnpm build` çalıştırılır. Üretim VPS yapılandırması, TLS ve yedekleme daha sonraki yayın aşamasında doğrulanacak.

İkinci terminalde `pnpm dev` çalıştır. Vite, `/api` isteklerini varsayılan olarak `http://127.0.0.1:3001` adresine iletir. Özel port kullanıyorsan istemciyi başlatırken `LIFE_API_ORIGIN` ortam değişkenini ayarla. Sunucu için isteğe bağlı `DATABASE_URL`, yerel Compose bağlantısının üzerine yazılır. Colyseus şehir odası `ROOM_PORT` (varsayılan 2567) üzerinde çalışır. Vite `/rooms` isteklerini ve WebSocket yükseltmelerini oraya iletir; özel port için istemciyi `LIFE_ROOM_ORIGIN` ile başlat. Üretimde hesap çerezi Secure olarak gönderilir ve aynı kaynakta HTTPS üzerinden servis edilmesi gerekir.

## Yönetim paneli (§40)

Panel oyunla aynı uygulamadaki ayrı sayfadır: `/admin.html`. İlk Super Admin komut satırından verilir; sonraki roller panelden:

```bash
pnpm db:role kisi@example.com super
```

Roller: `super`, `game_master`, `moderator`, `economy`, `content`, `support`; `none` rolü kaldırır. Panelden değişen sayı ve aç/kapa ayarları `game_settings` tablosunda durur; sunucu bunları açılışta ve her değişiklikte uygular, istemci sayfa açılırken okur. Ayarlar tek sunucu süreci içindir.

## GitHub Pages önizlemesi

`pnpm build:pages` yalnızca tarayıcıda çalışan dünya önizlemesini derler. Dosya yolları göreli olduğu için proje sitesinin alt dizininde çalışır. Hesap, cüzdan ve meslek işlemleri yerel Fastify ve PostgreSQL ortamını kullanır.

Pages yayın kaynağı GitHub Actions olarak ayarlanır. `Publish GitHub Pages` iş akışı `main` üzerindeki herkese açık repo gönderimlerinde ve elle çalıştırıldığında statik çıktıyı yayımlar. [GitHub Pages özel iş akışları](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

Üretimde ters vekil `/api` isteklerini HTTP portuna, `/rooms` isteklerini (HTTP ve WebSocket yükseltmesi, önek silinerek) `ROOM_PORT` değerine iletmelidir. Bilet deposu bellekte olduğundan şimdilik tek süreç çalıştırılmalıdır.

`ROOM_RECONNECT_SECONDS` (varsayılan 20) kopan bir bağlantının karakterini şehirde ne kadar tuttuğunu belirler. Oda, sunucu açılırken oluşturulur ve 300 kişide dolar.

## Başka bir ağdaki cihazlarla deneme (geçici tünel)

Tarayıcı yalnızca Vite adresine bağlanır; `/api` ve `/rooms` (WebSocket dahil) Vite vekili üzerinden yerel sunucuya gider. Bu yüzden yalnızca istemci portunu dışarı açmak yeter:

```sh
pnpm dev:server          # 3001 ve 2567, yalnızca bu makinede
pnpm dev                 # 5173
cloudflared tunnel --url http://localhost:5173
```

Komutun yazdığı `https://….trycloudflare.com` adresini diğer cihazlarda aç. Vite yalnızca `*.trycloudflare.com`, `*.ngrok-free.app` ve `*.ngrok.app` ana bilgisayar adlarına izin verir; başka bir adres için `LIFE_ALLOWED_HOSTS` ayarla. Bu yalnızca geliştirme denemesidir: adresi bilen herkes hesap açabilir, test veritabanını kullan ve işin bitince tüneli kapat. Kalıcı yayın için ters vekil, TLS ve Redis hâlâ yapılmadı.

## Güvenlik ayarları (§42)

- `NODE_ENV=production`: güvenli çerez ve ağ başına günde 5 yeni hesap (`LIFE_SIGNUPS_PER_DAY`).
- Ters vekil arkasında `TRUST_PROXY=1` şart; yoksa herkes tek adres sayılır. Vekil `X-Forwarded-For`'u kendisi yazmalı.
- İstemci dosyalarını sunan sunucu `apps/game-client/vite.config.ts` içindeki `securityHeaders` başlıklarını göndermeli, HTTPS'te ayrıca `Strict-Transport-Security`.
