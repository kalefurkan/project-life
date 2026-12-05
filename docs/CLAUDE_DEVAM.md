# Claude Code devir promptu

Project Life deposunda (`kalefurkan/project-life`, `main`) devam et. Önce `AGENTS.md`, `PROGRESS.md`, `TASKS.md`, `MASTER_SCOPE.md` ve `docs/CODEX_DEVAM.md` dosyalarını oku. Bu devir promptu sırayı güncelliyor. Ana şartnamedeki §6, §28, §29 ve §49 kabul koşullarını kontrol et. Türkçe yanıt ver.

## İlk iş — Karakter modellerini baştan tasarla

Kullanıcının referansı yerel `.local/referans/gorsel-dil-referanslari.png` dosyasının sağ alt panosu. Kullanıcı mevcut karakter tasarımını ve onu temel alan iki prosedürel yüz denemesini reddetti. Oyunda daha inandırıcı anatomi, gerçekçi yüz hatları ve kadın/erkek seçenekleri arasında yüz, saç ve tam boy siluette belirgin fark istedi. Mevcut mahalle, bina içi ve koyu mor arayüz çalışmaları onaylı görsel yönün parçasıdır.

- Uygulamadan önce kullanıcıya görsel yön için kısa tasarım soruları sor. Referansa yaklaşan stilize gerçekçilik önerisini ilk sıraya koy. Onay için teorik tarif yerine aynı açı ve ışıkta çalışan 3B kadın ve erkek örneklerini göster.
- Yüzü baştan modelle. Ayrı kafa siluetleri, çene ve elmacık kemiği hacmi, alından buruna geçiş, burun kanatları, göz çukurları, göz kapakları, dudak ve kulak anatomisini önden ve profilden karşılaştır. İki modelin farkı aynı ten, göz rengi ve benzer saç uzunluğuyla da okunmalı.
- Kadın ve erkek için saç siluetlerini ayrı tasarla. Kısa, dalgalı ve uzun kesimlerin saç çizgisi, yan hacmi ve arkası iki profilde de belirgin biçimde farklı görünsün. Mevcut kayıtlardaki saç değerlerini yeni modellere eşle. Kullanıcı başka bir saç tipini seçtiğinde model anında değişmeli.
- Gerçek 3B geometri ve materyal kullan. Modelleme veya 3B varlık üretim aracı kullanabilirsin. İçe aktarılan varlıkların ticari kullanıma uygun lisansını doğrula ve `ASSET_LICENSES.md` dosyasına yaz. Ücretli servis veya kredi kullanımı için önce sor.
- Yerelde `.local/karakter-devri/` içinde MakeHuman CC0 tabanından çıkarılmış iki baş geometrisi ve baş dokusu aday olarak mevcut. Bunlar oyunla bütünleştirilmedi ve görsel olarak onaylanmadı. Kaynakları MakeHuman `base.obj`, kadın ve erkek `young` baş dönüşümleri ve resmi sistem paketi genç diffuse dokularıdır. [Lisans](https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.md) · [Resmî sistem varlıkları](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html). Bu adaylar zorunlu değil. Aynı dizindeki `reddedilen-prosedurel-yuz.patch` yalnızca devir geçmişidir.
- Önizleme, oyuncu, çok oyunculu avatarlar ve NPC’ler aynı yeni model hattını kullanmalı. Kayıtlı görünüm alanları, boy ve vücut seçenekleri, kıyafet, gözlük, şapka, üniforma ve mevcut animasyonlar çalışmalı. Saç ile şapka ve gözlük arasında kırpışma olup olmadığını kontrol et.
- Masaüstü ve mobilde iki profil için önden, üç çeyrekten, yandan ve tam boy görüntü al. Saç değişimi, kayıt ve yeniden giriş sonrası aynı görünüm ile oyun içi yürüme animasyonunu doğrula. Çizim maliyetini ve mobil FPS’yi ölç, fiziksel cihaz ölçümünü ayrı belirt. Tasarım kullanıcı tarafından görsel olarak onaylanana kadar işi kapanmış sayma.

## Sonrası

Karakter tasarımı onaylanınca görsel kapsamın kalan denetimlerini raporla. Ardından ana şartnamenin §21 Siyasi Parti Sistemi için `docs/CODEX_DEVAM.md` üzerinden devam et. Değişiklikleri ilgili ilerleme belgelerine işle. Commit ve push için kullanıcı talebini bekle.
