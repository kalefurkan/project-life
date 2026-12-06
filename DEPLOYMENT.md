# Yerel geliştirme altyapısı

Aşağıdaki migration zinciri yeni bir Docker geliştirme veritabanı içindir. Mevcut bir veritabanında henüz uygulanmamış dosyaları sıra ile çalıştır. Örneğin 036 uygulanmışsa siyasi partiler için `037_parties.sql` ve `038_fictional_party_names.sql` dosyalarını yeni oyun sunucusunu başlatmadan önce uygula.

```sh
cp .env.example .env
docker compose up -d --wait
(
  set -e
  for migration in infrastructure/migrations/*.sql; do
    docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life < "$migration"
  done
  docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U life -d project_life < infrastructure/seed-dev.sql
)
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
