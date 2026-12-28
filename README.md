# Evamech Trade Intelligence — Günlük İş Geliştirme

Evamech için tel, kablo ve iletken üreticilerini araştıran; resmî uluslararası ticaret istatistiklerini, açık kaynak firma/konşimento verilerini ve kullanıcıya özel şifreli satış aksiyonlarını tek projede birleştiren web uygulaması.

**[Günlük Satış Komuta Merkezi](https://canermarangoz.github.io/evamech-trade-intelligence/cockpit.html)** · **[Küresel Müşteri Bulma](https://canermarangoz.github.io/evamech-trade-intelligence/global.html)** · **[Türkçe Kullanım Kılavuzu](KULLANIM_KILAVUZU.md)**

## İşlevler

| Modül | Kullanım |
|---|---|
| `cockpit.html` | Günlük kaynak sağlığı, yeni araştırma adayları, satış aksiyonları, vadesi gelen takipler, şifreli CRM |
| `global.html` | Ülke, bölge, sektör, makine/proses, ürün eşleşmesiyle üretici arama; kaynaktan belge araştırma; özel müşteri eşleştirme |
| `monthly.html` | UN Comtrade resmî son 6 ay HS/ülke ithalat ihracat dönemleri (ilk API senkronizasyonundan sonra) |
| `bilateral.html` | Ülke–ticaret ortağı/HS yıllık toplamları ve hesaplanan USD/kg |
| `index.html` | Resmî yıllık ülke/HS toplamları |
| `shipments.html` | Belge bağlantılı, tarihli, kısmi kamuya açık konşimento/ticari veri önizlemeleri; açıklanan miktar ve tutarlar |
| `catalog.html` | Voge, DeMa, QE, Eichler+Meier, Evamech PES/PP filtreleri ve Eastmac ürün aileleri |
| `vault.html` | Tek cihazda AES-GCM ile şifrelenen firma/teklif/fiyat/ticari kayıt defteri |

## Veri kaynaklarının kanıt düzeyi

- **UN Comtrade**: Gerçek resmî ülke–ürün / ülke–ticaret ortağı değerleri, aylık/yıllık. **Firma bazında kimden ne kadar alındığını göstermez.**
- **Üretici/dernek açık kaynakları**: Bir firmanın varlığı veya sektör ilişkisi; tek başına spesifik ürün alım kanıtı değildir.
- **Açık konşimento/ticari platform önizlemeleri**: Kaynakta belirtilen alıcı, satıcı, ürün, tarih, ağırlık, varsa tutar. Tam dünya kapsamı veya fatura fiyatı değildir.
- **GLEIF**: Tüzel kişi ve isim araması; yeni araştırma isimleri **üretici olduğu doğrulanmadan** ayrı filtrelenir. `data/lei_discovery.json` ve `data/discovery_queue.json` kesin müşteri listesi değildir.
- **Özel müşteri verileri**: Tamamen tarayıcı kasasında; açık GitHub deposuna yüklenmez.

## Otomatik yenileme

GitHub Actions üzerinden **günlük kontrol** yapılır:

- `trade-refresh.yml`: UN Comtrade yıllık resmî veri (API kotasını koruyarak son doğrulanmış veriyi tutar).
- `bilateral.yml`: Ülke–partner–HS toplamları.
- `monthly.yml`: Son altı ay için resmî aylık toplamlar.
- `registry.yml`: GLEIF şirket kimlik adayları.
- `lei-discovery.yml`: Üretici olduğu henüz kanıtlanmamış yeni GLEIF isim araştırmaları.
- `discover.yml`: Wikipedia sektör adı araştırma adayları.
- `daily-ops.yml`: Son kontrol tarihleri, kaynak hataları, kayıt sayıları, günlük değişiklik kaydı.
- `trade.yml`: GitHub Pages yayını.

Yayımlanan istatistiğin rapor dönemi ve günlük çalıştırma tarihi **farklı kavramlardır**. Sorgu hatasında önceki doğrulanmış veri korunur. GitHub zamanlanmış görevleri gecikebilir ve kamuya açık depolar uzun süre hareketsiz kaldığında devre dışı bırakılabilir.

## Gizlilik / lisans

Bu GitHub deposu **herkese açıktır**. Gizli müşteri fiyatı, sipariş, kişisel iletişim ve komisyonları buraya göndermeyin. Mevcut `vault.html` ve `cockpit.html` kasası tek tarayıcıda şifreli çalışır, otomatik cihazlar arası eşitleme içermez. Düzenli şifreli yedek alın. Kurumsal çok kullanıcılı kullanım için ayrı kimlik doğrulamalı özel sunucu ve izin modeli gereklidir.

**Kritik sınır:** Ücretsiz resmî veri ve açık kaynak araştırmasıyla dünyadaki her şirketin gerçek tedarikçisini, adetini ve fatura fiyatını eksiksiz göstermek mümkün değildir. Bu uygulama belgesiz satın alma ilişkisi veya fiyat üretmez; kaynak ve doğrulama seviyesini açıkça belirtir.

Kurulum, kullanım, kontrol tarihleri ve riskler için [**KULLANIM_KILAVUZU.md**](KULLANIM_KILAVUZU.md).
