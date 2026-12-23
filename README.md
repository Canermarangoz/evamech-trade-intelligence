# Evamech Trade Intelligence — Küresel Müşteri Bulma

## Yeni ana ekran: Küresel Müşteri Bulma

`global.html` — tel/kablo/iletken üreticilerinden kaynaklı hedef müşteri arama ekranı.

- 159 bölgesel dernek veya üretici sitesinden kaynaklı ek şirket/tesis adayı, 37 ülke.
- `data/companies.json` içindeki ilave firma profilleriyle birleştirilir; listede tekrarlar azaltılır.
- Bölge, ülke, üretim grubu, Evamech ürünleri (hadde, bow, filtre, ekstrüzyon, makine, kılavuz) ve ilişki durumuna göre filtreler.
- Firma detayında kaynak bağlantısı, imalatla teknik ürün eşleşmesi, mümkünse alıcı/satıcı adı içeren açık sevkiyat örnekleri ve araştırma bağlantıları.
- **Kendi müşterileriniz:** `/vault.html` üzerinde şifreli kasa oluşturup özel JSON portföyünü bir kez içe alın. `global.html` → "Şifreli CRM kasamdaki müşterileri aç" ile aynı tarayıcıdaki özel listeyi şifre çözüp geçici olarak karşılaştırın. Parola sunucuya gönderilmez. İsterseniz açık JSON'yu sadece tarayıcı belleğine yükleyebilirsiniz; açık dosyayı GitHub'a yüklemeyin.
- GitHub Pages + tarayıcı yerel depolama tek kullanıcı / tek cihaz çözümüdür; kurumsal çok kullanıcılı CRM/kalıcı yedek yerine geçmez.
- Wikipedia kategori isimlerinden gelen 41 yeni **doğrulanmamış araştırma adayı**, normal üretici listesinden ayrı filtrede tutulur. `.github/workflows/discover.yml` bu listeyi haftalık günceller.

**Temel sınır:** 180 civarı kamuya açık kaynaklı üretici/profil kaydı, dünyadaki tüm firmalar demek değildir. Arama sisteminde ürün ihtiyacı, tahmini uygunluk, şirket faaliyeti veya ülke ithalat değeri **belirli firmanın kimden ne kadar satın aldığına kanıt değildir.** Bu alanlar sadece açık sevkiyat/fatura belgesi bulunduğunda doğrulanmış olarak gösterilir. Ticari veri platformlarının otomatik ücretli veri erişimini ücretsizmiş gibi taklit etmiyoruz.


Ücretsiz, kaynak gösterebilen uluslararası tel / kablo ticareti araştırma prototipi.

## Canlı modüller

- **[Genel Bakış](index.html):** UN Comtrade resmî yıllık ülke / HS6 / ithalat-ihracat toplamları.
- **[Ticaret Ortakları](bilateral.html):** seçilmiş 5 raporlayan ülkenin 25 ticaret ortağına yönelik yıllık HS6 akışları, toplam USD, net ağırlık ve **hesaplanan ortalama USD/kg**. Bu bir şirketin fatura fiyatı değildir; tüm dünya kapsamı değildir.
- **[Firmalar](companies.html):** kaynak doğrulaması yapılmış gerçek şirket ve faaliyet profilleri. Şirket faaliyetini kanıtlamak, belirli bir ithalat yaptığını kanıtlamak değildir.
- **[Gerçek Sevkiyatlar](shipments.html):** kamuya açık konşimento ve ticari veri önizlemelerinden kaynağı görülebilen tarihli örnekler. Tarihsel ve kısmi; fiyatlar sadece kaynakta açıklanıyorsa görünür.
- **[Ürün Kataloğu](catalog.html):** Voge, DeMa, QE, Eichler+Meier, Evamech emülsiyon filtreleri ve Eastmac makine aileleri. Bütün SKU'lar değildir. HS eşleştirmeleri gümrük uzmanı incelemesi gerektirebilir.

## Kaynak doğruluğu

| Veri dosyası | İçerik | Tedarikçi / alıcı kanıtı |
|---|---|---|
| `data/trade.json` | UN Comtrade ülke toplamları | Hayır |
| `data/bilateral.json` | UN Comtrade ülke/partner toplamları | Hayır |
| `data/companies.json` | Kamuya açık şirket faaliyet bilgileri | Sadece ayrıca kaynaklı sevkiyat varsa |
| `data/shipments.json` | Kamuya açık örnek sevkiyatlar | Kaynakta görüldüğü ölçüde |
| `data/catalog.json` | Üretici ürün aileleri | İthalat/satış delili değildir |

**Veri kuralı:** Bilinmeyen ihracatçı, alıcı, tarihler, miktarlar veya fiyatlar asla uydurulmaz. `null` değerleri “açıklanmıyor” demektir. Konşimentonun brüt kg bilgisi adet fiyatı hesaplamak için kullanılamaz.

## Otomatik güncellemeler

1. `.github/workflows/trade.yml` — her gün 05:47 UTC'de resmî ülke toplamı kontrolü; API kotasını korumak için doğrulanmış dosya 6 günden gençse yeniden indirilmez.
2. `.github/workflows/bilateral.yml` — her Pazartesi 04:17 UTC'de ülke/ortak verisi; 5 raporlayan ülke, 25 seçili partner ve 3 doğrulanmış HS kategorisi. Diğer ülkeler veya ürün kodları için yeni kanıt ve API kotası değerlendirmesi gerekir.
3. GitHub Actions başarılı veri senkronizasyonunda sonuçları `main` dalına kaydeder, Pages yeniden yayımlanır.
4. API başarısızlığı sıfır ticaret anlamına gelmez. Önceki doğrulanmış dosya korunur; sorgu hataları iş akışı kayıtlarına yazılır.

### Güvenli API kurulumu

GitHub → Settings → Secrets and variables → Actions → **New repository secret**

- Name: `COMTRADE_API_KEY`
- Value: UN Comtrade abonelik API anahtarı

Anahtarı kaynak koda, CSV'ye, ekran görüntüsüne ya da herkese açık GitHub issue'suna yazmayın.

### GitHub Pages

Settings → Pages → Source: GitHub Actions.

`https://canermarangoz.github.io/evamech-trade-intelligence/`

## Önemli kısıtlar

- UN Comtrade **şirket bazlı gümrük beyannamesi** sunmaz. Firma bazlı veri uygun lisans veya açık birincil kaynak gerektirir.
- ImportYeti ve diğer ticari veri platformlarının ücretsiz web önizlemeleri otomatik/veri tabanı düzeyinde yeniden dağıtım hakkı sağlamayabilir. Toplu izinsiz scraping yoktur.
- Ticari sır, özel fiyat, müşteriye ait fatura, kişisel iletişim verisi bu public depoya yüklenmemelidir. Özel CRM için kimlik doğrulamalı ayrı altyapı gereklidir.
- `trade.json` ve `bilateral.json` yıllık dönemlerdir; kaynakların gecikmesi nedeniyle günlük yeni istatistik olmayabilir.
- Seçilmiş HS kodları (820720, 847940, 847720) her ürünün nihai GTİP'i değildir; bazı ürünlerin tarife kodları henüz kontrol bekliyor.
