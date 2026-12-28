# EVAMECH Trade Intelligence — Kullanım Kılavuzu (28.12.2026)

## İlk giriş: günlük kullanım

**Günlük ana ekran:** https://canermarangoz.github.io/evamech-trade-intelligence/cockpit.html

1. **Veri kaynaklarının güncelliği:** Hangi resmî verinin hangi tarihte kontrol edildiğini inceleyin. "Güncel kontrol" her gün yeni ticaret gerçekleştiği veya yeni istatistik açıklandığı anlamına gelmez.
2. **Yeni araştırma fırsatları:** Son 30 günün eklenen kaynaklı firmalarını ve doğrulanmamış sicil adlarını karşılaştırın.
3. **Özel müşteri takibi:** Daha önce /vault.html sayfasında oluşturduğunuz kasa parolasıyla kilidi açın. Kasa aynı cihaz ve tarayıcıda bulunmalıdır.
4. **Müşteri listesini içe alma:** Şifreli kasayı açınca **Önceki müşteri portföyümü ekle (JSON)** ile `evamech_ozel_portfoy_global_20261223.json` dosyasını seçin. Dosya GitHub sunucusuna gönderilmez. İlk açık JSON dosyasını güvenli yerde tutun, herkese açık GitHub deposuna koymayın.
5. **Yeni satış aksiyonu:** Firma, ürün, yapılacak iş, son tarih, öncelik ve satış aşamasını doldurun. Geçmiş ve mevcut müşteri kayıtlarıyla ilişkilendirilebilir.
6. **Takip:** Geciken işler ile 7 gün içinde yapılacaklar otomatik hesaplanır. Şifreli yedeği düzenli indirin.

## Günlük iş geliştirme akışı

- **Küresel firma bul:** https://canermarangoz.github.io/evamech-trade-intelligence/global.html
- Ülke, sektör, malzeme ve Evamech ürün ailelerine göre filtrele.
- Firma profilinde **resmî şirket kaynağı** ve **gerçek alıcı-satıcı belgesi** ayrımını kontrol et.
- Kanıtı olan kayıtlarda tarih, ürün, miktar, ağırlık, karşı firma, belge numarası ve açıklanmışsa USD tutarı görünür.
- **Satış aksiyonuna ekle** ile firmayı özel satış takibine aktar.
- Almanya'daki Voge bow ve DeMa hadde satışlarında distribütör/bölge kısıtlarını dikkate al.
- CSV sonuçlarını dışa aktar. Toplu ticari platform verileri lisans olmadan indirilemez.

## Veri otomasyonu

GitHub Actions içindeki zamanlanmış işler her gün kontrol amacıyla çalışır (kuyruk ve zaman kaymaları olabilir):

| İşlem | Amaç |
|---|---|
| UN Comtrade yıllık | Ülke–ürün yıllık resmî ticaret kayıtları |
| UN Comtrade ikili ticaret | Raporlayan ülke → ticaret ortağı ülke–HS6 toplamları |
| UN Comtrade aylık | Son 6 ay için seçilmiş ülke–HS6 ithalat/ihracat toplamları |
| GLEIF tüzel kişi eşleştirmesi | Mevcut açık şirket profillerine olası tüzel kişi karşılığı |
| GLEIF isim araması | "Cable", "Kablo", "Wire" vb. içeren **henüz üretici olduğu doğrulanmamış** şirket adı adayları |
| Wikipedia kategori taraması | **Doğrulanmamış** yeni araştırma isimleri |
| Günlük kaynak raporu | Kayıt sayıları, başarılı kontrol tarihleri, hatalar ve son 30 günün yeni adayları |
| GitHub Pages | Yeni kamuya açık dosya oluştuğunda web sitesini yayımlar |

**Önemli:** Ülke veya ürün istatistiği yayımlanmamışsa "sıfır ticaret" anlamına gelmez. Aylık veri ülkeden ülkeye farklı gecikmeyle gelir. 6 haneli HS kategorileri Evamech ürünlerini eksiksiz ayırmayabilir.

## Firma bazlı satın alma fiyatları / gümrük bilgileri

- Ücretsiz UN Comtrade verileri **şirket ismi, alıcı/satıcı, fatura fiyatı** sunmaz.
- Açık konşimento önizlemeleri, bazı pazarlarda firma ve ürün gösterir; fatura tutarı yoksa boş bırakılır.
- Ticaret değeri / kg veya açık önizleme tutarı **doğrulanmış birim fiyat değildir**.
- GLEIF'de aktif tüzel kişi bulunması şirketin üretim veya ithalat yaptığını ispatlamaz.
- Dünya genelindeki bütün alıcı ve tedarikçilerin sevkiyat / fiyat geçmişini ücretsiz garanti eden kaynak yoktur. Lisanslı ve doğru kullanıcı izinli ek kaynaklar olmadan bu kapsam sağlanamaz.

## Güvenlik ve yedek

- GitHub deposu ve GitHub Pages **herkese açık**. Ticari sırları, kişisel müşteri iletişim bilgilerini veya özel fiyatları buraya koymayın.
- Şifreli kasa sadece aynı tarayıcının `localStorage` alanında tutulur. AES-GCM cihazdaki veriyi şifreler; bu, erişim kontrollü çok kullanıcılı kurumsal CRM ile aynı güvenlik düzeyi değildir.
- Parola unutulursa mevcut şifreli veri kurtarılamayabilir; tarayıcı verisi silinirse şifreli yedek gerekir.
- Farklı bilgisayar ve telefonlar arasında otomatik eşitleme henüz yoktur. Bu, çok kullanıcılı kullanımdan önce yapılması gereken geliştirmedir.
- GitHub kamuya açık depolarda zamanlanmış Actions işleri uzun süre depo etkinliği olmazsa (60 gün) kapatılabilir; periyodik olarak Actions ekranını kontrol edin.

## Geçerlilik

Bu, kaynaklı müşteri araştırması ve **tek tarayıcıda çalışan şifreli satış aksiyonu takibi** için operasyonel bir ilk sürümdür. Tüm dünya için gerçek firma bazlı satınalma veri seti değildir. Firma kaynakları, şirket kimliği ve teknik ürün uyumu düzenli manuel kalite kontrol de gerektirir.
