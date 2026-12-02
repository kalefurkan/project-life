# Yerel geliştirme altyapısı

Aşağıdaki migration zinciri yeni bir Docker geliştirme veritabanı içindir. Mevcut bir veritabanında yalnızca henüz uygulanmamış dosyaları sıra ile çalıştır. 015 uygulanmışsa 016, 017, 018 ve 019 hâlâ uygulanmalıdır. 013 öncesinde eski oyun sunucusunu durdur ve ardından yeni sürümü başlat.

```sh
cp .env.example .env
docker compose up -d --wait
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life < infrastructure/migrations/001_world.sql
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life < infrastructure/migrations/002_accounts.sql
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life < infrastructure/migrations/003_life.sql
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life < infrastructure/migrations/004_bank_work.sql
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life < infrastructure/migrations/005_market_shifts.sql
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life < infrastructure/migrations/006_market_career.sql
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life < infrastructure/migrations/007_courier.sql
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life < infrastructure/migrations/008_barber.sql
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life < infrastructure/migrations/009_construction.sql
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life < infrastructure/migrations/010_office.sql
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life < infrastructure/migrations/011_presence.sql
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life < infrastructure/migrations/012_companies.sql
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life < infrastructure/migrations/013_company_shifts.sql
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life < infrastructure/migrations/014_company_production.sql
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life < infrastructure/migrations/015_company_roles.sql
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life < infrastructure/migrations/016_character_customization.sql
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life < infrastructure/migrations/017_lodging.sql
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life < infrastructure/migrations/018_character_foundations.sql
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life < infrastructure/migrations/019_needs.sql
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life < infrastructure/seed-dev.sql
pnpm dev:server
```

PostgreSQL ve Redis portları geliştirme makinesinin loopback adresine bağlanır. Seed geliştirme içindir. İstemciyi derlemek için `pnpm build` çalıştırılır. Üretim VPS yapılandırması, TLS ve yedekleme daha sonraki yayın aşamasında doğrulanacak.

İkinci terminalde `pnpm dev` çalıştır. Vite, `/api` isteklerini varsayılan olarak `http://127.0.0.1:3001` adresine iletir. Özel port kullanıyorsan istemciyi başlatırken `LIFE_API_ORIGIN` ortam değişkenini ayarla. Sunucu için isteğe bağlı `DATABASE_URL`, yerel Compose bağlantısının üzerine yazılır. Colyseus şehir odası `ROOM_PORT` (varsayılan 2567) üzerinde çalışır. Vite `/rooms` isteklerini ve WebSocket yükseltmelerini oraya iletir; özel port için istemciyi `LIFE_ROOM_ORIGIN` ile başlat. Üretimde hesap çerezi Secure olarak gönderilir ve aynı kaynakta HTTPS üzerinden servis edilmesi gerekir.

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
