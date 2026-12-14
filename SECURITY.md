# Güvenlik (§42)

| Risk | Önlem | Test (`tests/`) |
|---|---|---|
| Hız / ışınlanma hilesi | Hareketi sunucu hesaplar; istemci yalnız girdi yollar | `rooms`, `presence`, `move-net` |
| Para ve envanter çoğaltma | Çift kayıtlı defter, satır kilidi, istek kimliğiyle tek uygulama | `economy`, `replay`, `life` |
| Sahte maaş / görev | Süre, yer ve ilerleme sunucuda tutulur; bir kez ödenir | `professions`, `courier`, `construction`, `office` |
| Bot ve çoklu hesap | İstek sınırı, ağ başına günlük kayıt sınırı, panelde aynı ağ listesi | `security` |
| Seçim manipülasyonu | Yaş şartı, duyurudan önce açılmış hesap, tek oy makbuzu | `elections`, `government` |
| API kötüye kullanımı | Dakikada 1200 istek/IP, gövde 8 KB, şema doğrulama | `server`, `security` |
| Yetki yükseltme | Bölüm bazlı roller; rolü yalnız Super Admin verir; her işlem denetim kaydında | `panel` |
| SQL injection | Değerler parametreyle gider; sorguya yalnız koddaki sabit adlar eklenir | `security` |
| XSS | React kaçışlaması, `dangerouslySetInnerHTML` yok, Content-Security-Policy | — |
| Oturum hırsızlığı | HttpOnly + SameSite=Strict çerez, veritabanında yalnız özet, hesap başına 10 oturum, askıda oturum geçersiz | `accounts`, `security` |
| Parola deneme | IP başına dakikalık sınır, hesap başına 15 dakikada 10 yanlış | `security` |
| WebSocket spam | Saniyede 45 mesaj, tek kullanımlık oda bileti, mesaj biçimi denetimi | `rooms` |
| Sahte ödeme bildirimi | Sunucu makbuzu doğrular; aynı makbuz bir kez yazılır; gerçek sağlayıcı yoksa mağaza kapalı | `economy` |

Bilinen sınırlar: e-posta doğrulaması ve CAPTCHA yok; sayaçlar sunucu belleğindedir (yeniden başlatınca sıfırlanır); hesap kilidi, e-postayı bilen birinin o hesabın girişini 15 dakika engellemesine izin verir.

Gizli anahtarlar `.env` dosyasında tutulur ve depoya girmez; örnek `.env.example`.
