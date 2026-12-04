# İki öneri — henüz yön seçilmedi

Ortak gerçekler, görev, kaynak kilitleri ve sonraki aşama `brief.md` içindedir. Bu dosya ilk dilimin tasarım kontratıdır; ayrıca ikinci bir tasarım/requirement ledger'ı oluşturmaz. Her iki öneri de ürün modundadır, video/animasyon gerektirmez ve aynı yerel not eylemini sunar.

| Gözlenebilir karar | A — Sessiz galeri | B — Açık atölye fişi |
|---|---|---|
| Tam kompozisyon | Asimetrik iki ana sütun; solda başlık ve açık ürün sahnesi, sağda uzun bir yapılandırma/not sütunu | Üstte yatay başlık satırı; merkezde çerçeveli ürün, iki yanında seçim sütunları; altta yatay proje/not/eylem şeridi |
| Görsel hiyerarşi | Önce büyük, cümle biçimli serif başlık; sonra hafif etiketli ürün; sessiz form sütunu | Kalın, büyük harfli sans başlık; cetvel gibi düzenli ayırıcılar; fiş başlıkları ve merkez ürün |
| Tipografi | Sistem Georgia/Times serif display; Arial gövde; küçük Courier etiketler | Arial/Helvetica ağır sans display; Courier durum/ürün etiketleri; sayısal adım ritmi |
| Ürün çerçevesi | Kaynak dikdörtgeni açık yüzeyin parçası; dış ürün kartı yok; ton örneği altta, isimler aynı satırda | Çift yan çizgili beyaz bir ürün bölmesi; seçimler solda/sağda; alt bölümde özet bandı |
| Renklerin görevi | Keten benzeri açık kâğıt, ayrı sıcak form yüzeyi, ölçülü oksit vurgu | Serin açık atölye zemini, güçlü koyu yeşil mürekkep, dolu seçili seçenekler |
| Masaüstü eylem | Ürünle aynı çalışma alanında dikey adlandırma ve hazırlama sütunu | Seçimlerin altına yayılmış yatay adlandırma, kısa not ve hazırlama satırı |
| Telefon kompozisyonu | Başlık → ürün/özet → ayrı açık zeminli not bölmesi; seçenekler iki yan yana hücre | Başlık → ürün/özet → iki seçim grubu yan yana → çizgilerle ayrılmış tam genişlikte alanlar/eylem |
| Başlıca marka hipotezi | Dokunsallık ve dikkat, cömert boşluk ve ürün çiziminin sessiz sunumuyla hissedilir | Titizlik ve doğrudanlık, tek fişte düzenlenmiş kararlar ve açık bilgi hiyerarşisiyle hissedilir |
| Risk / render sorusu | Uzun Türkçe başlık ürün/eylemi gereksiz aşağı itiyor mu? Serif sistem fallback'leri karakteri koruyor mu? | Üçlü seçim alanı orta genişlikte sıkışıyor mu? Büyük harfli Türkçe başlık rahat okunuyor mu? |

Renk veya aynı ızgaranın yoğunluk ayarı iki yönü açıklamaya yetmez: DOM yerleşimi, ürünün konumu, formun ana ekseni, başlık davranışı ve telefon düzeni farklıdır. Bu farkların kalitesi yalnız gerçek render'da değerlendirilebilir.

## Ortak durum ve sunum kontratı

- İlk durum: Çelik / Grafit. Her seçenek yerel radio input'tur; seçili durum hem gerçek işaret hem dolgu/kenarla görünür. Renk tek işaret değildir.
- Önizleme: gerçek kaynak çizim her zaman tamdır; malzeme/yüzey tonu yanındaki küçük örnekte değişir. İki seçim adı, yakın `aria-live` özette ve hazırlanan dosyada tekrar edilir. Bir görselin fiziksel numune olduğu söylenmez.
- Odak: görünür halka; hata sonrası proje alanı; hazırlamadan sonra “Notunuz hazır” başlığı. Hazırlanan metin klavyeyle seçilebilir, indirme bağlantısı gerçek Blob URL'sidir.
- Durumlar: ilk/boş alan; geçersiz ad; düzeltilmiş ad; hazırlanmış içerik; değişiklikle eski dosyanın kaldırılması; dosya URL'si üretilemezse metni kopyalama. Yükleme veya gönderildi durumu gerektiren arka uç yoktur.
- Veri ömrü: yalnız açık sayfa, storage yok; yenilemede başlangıç. Notunuzu yenilemeden önce indirme uyarısı vardır.
- Hareket: yok; gerekli içerik CSS/HTML'de. Reduced-motion kuralı de facto aynı statik kompozisyonu verir. JS yoksa dosya eylemi devre dışıdır ve nedeni görünürdür.
- Boyutlar: A geniş ekranda asimetrik iki sütun; 900 px altında seçenekler dikey; 680 px altında tek akış. B 1050 px altında proje/not iki sütun ve eylem alt satır; 700 px altında ürün önce ve seçim grupları yan yana. Gerçek 320/390/768/1024/1440/1920 px ve aradaki içerik kaynaklı kırılmalar parent tarafından kontrol edilmelidir.

## Parent için planlanan render kabulü

İki yönü aynı 1440×900 ve 390×844 CSS px başlangıç/sonuç durumlarında karşılaştırın; ayrıca 320, 768, 1024, 1920 genişlik ve zoom/reflow kontrolü yapın. Tam kaynak dikdörtgeni ve bütün ürün, görünüm/üretim ayrımı ve form eylemi erişilebilir olmalı. Boş adla hata ve odak, düzeltme, tüm seçim çiftleri ve indirilen UTF-8 dosyasındaki gerçek seçilen değerler ayrı davranış gözlemi ister. Konsol/ağ hataları ve beklenmeyen dış istek olmaması gözlenmeli. Gerçek metin veya çizim gizlenerek viewport hedefi karşılanmamalı.

Yön seçimini ürün gerçeklerinin anlaşılması, titiz/dokunsal/doğrudan marka uyumu, kararın nota taşınmasının açıklığı ve telefon kullanılabilirliği üzerinden yapın. Bu builder puan veya kabul vermemiştir: Creative Quality UNOBSERVED; UX Quality NOT_RUNTIME_VERIFIED; Technical Quality yalnız çevrimdışı kontrollerle sınırlı; Verification Confidence tarayıcı/bağımsız kabul bekliyor.

## Sonraki aşama — şimdi uygulanmaz

Parent iki öneriyi gerçekten kullanır, birini bağımsız seçer ve kabul edilmiş kaynak/kopya/asset/eylem hash'lerini checkpoint'e bağlar. Taze bağlam builder'ına yalnız seçilen önerinin dosyaları, gerçek checkpoint ve ortak brief verilir. O builder açıklama, görünüm karşılaştırması ve tam footer ekler; ilk dilimin kilitlerini yeniden ölçer, değiştirmez. Sonuç için ayrı bağımsız UX/tasarım kabulü gerekir. Bu ilk dilimler tam site değildir.
