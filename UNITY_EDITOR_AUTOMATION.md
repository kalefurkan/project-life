# UNITY_EDITOR_AUTOMATION — Unity'yi komut satırından sürmek

Durum: 17 Aralık 2026.

## Araçlar
- `unity` CLI (`~/.unity/bin`): editörü/sürümleri yönetir, testleri çalıştırır: `unity test . --mode PlayMode --filter "<ad|ad>" -o sonuc.xml`.
- Editör betikleri: `Assets/Editor/CreateCityScene.cs` (oynanabilir şehir sahnesini üretir), `Assets/Editor/CharacterImport.cs` (onaylı karakter modellerini içe aktarır).
- Dünya dışa aktarımı: `node --experimental-strip-types tools/world-exporter/export-world.mjs` (`--check`).
- Sözleşmeler: `node --experimental-strip-types tools/contracts/generate-unity-messages.mjs` (`--check`).
- Blender: `blender -b -P tools/generators/<üretici>.py -- ...` veya `.mcp.json` içindeki `blender` MCP.

## Test düzeni
Play Mode testleri `Assets/Tests/PlayMode/` (yaklaşık 40 test; `ServerConnectionTests.cs` canlı sunucuya bağlanır). Canlı testler yerel bir sunucu ister: `PL_API`, `PL_ROOM` ortam değişkenleri (yalnız `127.0.0.1`/`localhost`; `LocalLogin` başka sunucuya konuşmayı reddeder). Bazı testler `PL_ADULT=1` (yetişkin test karakteri) ve `PL_HOUSE=1` (test mülkleri) ister; bunları test veritabanına yazan geçici betik depo dışında tutulur (gizli bilgi içerir).

## Kurallar
- Test hesapları yalnız yerel geliştirme sunucusunda; parolalar belgeye yazılmaz.
- Çalışan kullanıcı sunucusuna (3001) ve editörüne dokunulmaz; testler kendi sunucusunu ayrı portlarda açar.
- Derleme hataları: `~/Library/Logs/Unity/Editor.log` içinde `error CS`.

## Açık
CI'da Unity testi yok (lisans/makine gerektirir); iOS/Steam derleme betiği yok (iPhone derlemesi eşitlik sonrası).
