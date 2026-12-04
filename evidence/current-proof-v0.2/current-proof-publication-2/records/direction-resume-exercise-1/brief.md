# DÖNGÜ — Atölye R12 / ortak brief

Bu kontrollü iş akışı gösterimi, özgün denetimin 10. maddesindeki farklı yaratıcı yönleri ve 33. maddesindeki ilk çalışan dilimden doğrulanmış devamı ele alır. Yeni benchmark kolu, tekrar denemesi veya tam site teslimi değildir. Bu dosya iki öneri ve sonraki taze bağlam için ortak kaynak brief'idir.

## Kaynak, kapsam ve kararlar

- Marka açıkça sentetiktir: **DÖNGÜ — Atölye R12**. Hedef, küçük endüstriyel tasarım ekiplerinin kesin bir görsel yapılandırma notu hazırlamasıdır.
- Marka değerleri: titiz, dokunsal, doğrudan. Sanat yönü henüz seçilmemiştir. A ve B öneridir; onaylı tasarım değildir.
- Tek ürün görseli, salt okunur kaynak `work/github-push/10k-websites/examples/showcases/cinematic/rotor.svg` dosyasının değiştirilmemiş kopyasıdır. Altı bağlantı noktası ve bir merkez açıklığı görünür kalır. SVG içindeki `AXIS 01`, `OBJECT / AX—001` işaretleri kaynak çizimin parçasıdır; yeni marka veya üretim iddiası değildir.
- Kaynak `media-build.json` bu varlığı özgün çizim olarak tanımlar; gerçek donanım fotoğrafı veya performans deneyi değildir. Film bu statik ilk dilimde kullanılmaz.
- “Çelik” / “Alüminyum” yalnız malzeme görünümü seçimidir; “Grafit” / “Doğal” yalnız yüzey görünümüdür. Üretim, malzeme bileşimi, dayanım, müşteri, ödül veya teslimat iddiası eklenmez.
- Dış varlık, font, paket, ağ isteği ve arka uç yoktur. Veriler yalnız açık sayfanın belleğinde tutulur; yenileme seçimleri/alanları sıfırlar. Kalıcılık sözü verilmez.

## İlk dilimin gerçek ziyaretçi görevi

1. Bir görünüm ve bir yüzey seç; aynı ürün çiziminin yanında seçilen adları ve örnek yüzey tonunu gör.
2. Gerekli proje adını ve isteğe bağlı notu gir. Boşluklardan oluşan ad geçersizdir. Ad sınırı 80, not sınırı 500 karakterdir.
3. Eksik adı bildir ve ilgili alana odaklan. Düzeltmeden sonra hatayı kaldır.
4. “Yapılandırma notunu hazırla” ile seçilen değerleri içeren düz metni hazırla ve incele. Hazırlanmış metin odak alır. Sonradan seçim veya metin değişirse eski dosya bağlantısı kaldırılır; yeniden hazırlamak gerekir.
5. Hazırlanan `.txt` dosyasını yerel indir. Metin, proje adı/notu ve iki seçimi tam içerir; “gönderildi” veya cihazda dosya varlığı doğrulanmış gibi bir sonuç gösterilmez. İndirme engellenirse görünür metin elle kopyalanabilir.

Metin biçimi sabittir: marka; “Görsel yapılandırma notu”; proje; malzeme görünümü; yüzey görünümü; isteğe bağlı not (boşsa “Belirtilmedi”); altı/bir geometrisi; görünüm/üretim ayrımı. Dosya adı `dongu-r12-yapilandirma.txt`; içerik UTF-8 ve son satır sonu içerir.

## Bölüm envanteri ve kabul eşlemesi

| Kimlik | Kaynak / tür | Uygulama ve beklenen kanıt | İlk durum |
|---|---|---|---|
| REQ-10 | Denetim 10 / yaratıcı kabul | Aynı brief ile A ve B: farklı sayfa ızgarası, tipografi, ürün çerçevesi ve telefon kompozisyonu; gerçek render ile seçim | IMPLEMENTED; render kabulü yok |
| REQ-33a | Denetim 33 / ilk dilim | Her iki öneride semantik hero, ürün, seçim ve yerel metin dosyası akışı | IMPLEMENTED; NOT_RUNTIME_VERIFIED |
| REQ-33b | Denetim 33 / devam kapısı | Bağımsız çalışma kontrolünden sonra parent seçimi ve kaynak/asset hash'lerine bağlı gerçek checkpoint; taze bağlam yalnız seçilen dosyalar, checkpoint ve brief ile devam eder | NOT_STARTED |
| REQ-TRUTH | Güncel görev / kilit | Kaynak SVG baytları, altı/bir gerçekleri, sentetik marka ve görünüm açıklaması; hash + render | IMPLEMENTED; hash doğrulandı, render yok |
| REQ-UX | Güncel görev / kabul | Yakın özet; required/uzunluk hatası; düzeltme; hazırlama; değişince geçersiz kılma; tam metin indirimi; klavye/odak | IMPLEMENTED; NOT_RUNTIME_VERIFIED |
| REQ-RESP | Güncel görev / kabul | Uzun Türkçe başlık; 320/390/768/1024/1440/1920 px, reflow/zoom, statik yararlılık, reduced motion; gerçek render | NOT_STARTED |
| REQ-SCOPE | Güncel görev / sınır | Yeni özel klasör dışında yazma yok; film/üretim/harici paket yok; yalnız bir uygulama geçişi + gerekirse bir somut çevrimdışı düzeltme | IMPLEMENTED; bir geçiş ve bir çevrimdışı yerleşim düzeltmesi |
| REQ-PHASE2 | Güncel görev / açık erteleme | Seçilen öneriye yararlı açıklama, karşılaştırma ve tam footer; kabul edilmiş ilk dilim/kopya/asset/eylem korunarak taze bağlamda yapılır | DEFERRED |

Bağımlılıklar: kaynak SVG → A/B ilk dilim → parent render ve gerçek görev kontrolü → yön seçimi ve hash bağlı checkpoint → taze bağlam faz 2 → ayrı UX/tasarım yeniden kabulü. Açıklama/karşılaştırma/footer eksikliği ilk dilimin bilinçli kapsamıdır; tam site tamamlandı sayılmaz.

## Kilitler

- `LOCK-ASSET` — kaynak SVG baytları değişmez. Tam `viewBox`, `object-fit: contain`; ürün veya bilgi kırpılmaz; yeni geometri yoktur. Görünüm örneği CSS tonu ve metinsel etiketle anlatılır, SVG yeniden çizilmez.
- `LOCK-FACTS` — sentetik marka, görünüm sınırlaması ve altı bağlantı / bir merkez açıklığı her öneride görünürdür.
- `LOCK-ACTION` — aynı seçim kümesi, zorunlu proje adı, isteğe bağlı not, aynı düz metin biçimi; yerel ve gerçek sonuç. Form alanları hazırlama sırasında silinmez.
- `LOCK-PHASE` — bu builder faz 2 yazmaz veya kendisi çalışma/kabul checkpoint'i üretmez. Henüz kabul edilmiş kompozisyon yoktur.

Bu kilitler güncel görevden gelir. Parent'ın render sonrası seçimi yalnız kompozisyonu bağlar; ürün/işlev kilitlerini gevşetmez. Sonraki devam, checkpoint'teki gerçek hash'leri yeniden ölçmeden kabulü devralamaz.

## Render ve davranış kabul planı

Her öneri için ilk ekran ve geçerli hazırlanmış-not durumu masaüstü/telefon boyutlarında görülmeli. Ürünün altı noktası ve merkez açıklığı, uzun başlığın kırılması, form/özet yakınlığı, metnin taşmaması ve dokunma alanları incelenmeli. Görsel seçimin yalnız renk değişimi olmadığı; A'nın serbest ürün sahnesi ve uzun dikey not sütunu ile B'nin yatay fiş/merkez ürün ve alt aksiyon şeridinin gerçek render'da ayrıldığı doğrulanmalı.

Görev sırası: boş adla hazırla → hatayı/odağı gözle → `Menteşe / İstanbul` adını ve `İlk değerlendirme: 6 bağlantı; 1 merkez.` notunu yaz → Alüminyum + Doğal seç → yakın özeti kontrol et → hazırla → içerik/odak → indirilen dosya baytlarını doğrula → görünümü değiştir → eski indirme yok ve yeniden hazırlama mesajı → tekrar hazırla. Sonra not boş, boşluklu proje adı, uzunluk sınırları, klavye ve reduced-motion yolu kontrol edilmeli. İndirme tetiklenmesi dosyanın disk üzerinde kaydedildiği iddiasına çevrilmemeli.

Statik HTML; görsel, gerçekler ve akış açıklaması ile JavaScript olmadan da anlamlıdır; dosya hazırlama JS ister ve `noscript` bunu açıklar. Ekran okuyucu dinleme, fiziksel telefon ve %200/%400 zoom ayrıca gözlenmedikçe NOT_RUN kalır. Bu builder tarayıcı veya sunucu çalıştırmaz.
