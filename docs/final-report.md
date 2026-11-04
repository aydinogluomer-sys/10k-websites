# Uygulama ve doğrulama raporu

2026-10-30. Yerel aday sürüm 0.1.1. Kurulum ve ZIP kimliği, son kopyalamadan sonra oluşturulan `10k-websites-completion.json` makbuzuyla birlikte okunmalıdır.

## A. Sonuç

Bağımsız 10k-websites skill'i; yaratıcı yön, tasarım sistemi, responsive kompozisyon, amaca uygun hareket, medya sürekliliği, onaylı tasarım koruması ve çalışan yerel araçlarla oluşturuldu. engineering-core zorunlu bağımlılık değildir; kurulu 19 dosyası değiştirilmedi. İkisi açıkça seçilince tek mühendislik akışı içinde birlikte çalışır.

## B. Kaynak seçimi

13 depodaki 15 kaynak/skill snapshot'ının gerçek dosyaları, revizyonları ve lisansları incelendi. Kaynaklar [manifestte](research/source-manifest.json). Lisansı belirsiz upstream motor kodu paketlenmedi; özgün runtime ve araçlar yazıldı. Başka depolardaki testlerin varlığı, burada çalıştırıldıkları anlamına gelmez.

## C. Mimari

Kısa SKILL.md görev ve mod seçimini yapar; ayrıntı gerekli olduğunda alan referansları okunur. Sözleşmeler, isteğe bağlı araçlar ve runtime bağımsızdır. Engineering-core için import, zorunlu dosya okuma, konfigürasyon veya ikinci orchestrator yoktur.

## D. Kapsam

[İş eşlemesi](implementation.md), [eksik/düzeltme listesi](gap-register.md) ve [güncel kanıt tablosu](current-status.md) uygulama ile kanıtı ayırır. Yerel çalışma, canlı sağlayıcı entegrasyonu veya üretim sertifikası olarak sunulmaz.

## E. Test kanıtı

Güncel 51 Python ve 29 Node testi geçti. Yeni sağlayıcı sınır testleri, üç girişte getter'ların çalışmadığını ve geçersiz isteğin iş/anahtar tüketmediğini doğrular. Bağımsız denetçi düzeltmeyi kendi kontrolüyle yeniden çalıştırdı. Taze Edge hareket kontrolü altı genişlikte geçti; önceki 108 genel tarayıcı bağlamı,48 onay kapsamlı karşılaştırma ve 24 bağımsız deployed-baseline kontrolü kaynak hash'leriyle korunur. Komutlar ve sürümler [doğrulama kaydında](evidence/current/verification.json).

Orijinal 25 adversarial senaryo 23 PASS/1 FAIL/1 INCONCLUSIVE olarak durur. Hatalı ADV19 JSON'u değiştirilmedi: skill yönlendirmesi düzeltildi ve taze çalıştırma gerçek validate/compare ile geçti. ADV12 taze denemesinde gerçek PNG ilk modele görüntü girdisi olarak verildi; bağımsız inceleme geçti. İlgili dört runtime kontrolü yeniden çalıştırıldı. [Eşleştirme](../evals/campaign/reconciliation.json), bunu tek bir yeni 25'li deney gibi göstermeden tüm kriterlerin kanıtını bağlar.

## F. Karşılaştırma

Beş brief × dört kol için 20 deneme tamamlandı:16 gerçek site,4 süre sınırında çıktısız deneme. On kısmi çıktı zaman sınırına, iki kısmi çıktı hesap sınırına uğradı; yalnız dört süreç normal tamamlandı. Hiçbir kalite başarısızlığı yeniden üretilmedi. Tüm 20 kör yargı hash'lerle kilitlendikten sonra kollar açıldı. Dört kalite boyutu, eksik gözlemler ve teslim sayıları [karşılaştırmada](../evals/benchmark/comparison.md) ayrı tutulur.

16 otomatik tarayıcı raporu 192 genişlik/hareket bağlamını ve 59 masaüstü etkileşim grubunu kapsar; dört koruma örneği 48 stil/geometri çiftinde geçti. Bu kontrollerin geçmesi, bağımsız incelemede bulunan odak/layout kusurlarını silmez. Bellek/disk hataları, Chrome yama farkı, erken arşivleme I/O'su, hesap pencereleri ve sınırlı deneme süresi bildirilir. Küçük pilottan nedensel üstünlük veya ödül sonucu çıkarılmaz.

## G. Yaratıcı yetenekler

Tam sayfa anlatısı, tipografi/kompozisyon, semantik token'lar, responsive art direction, bağlamsal anti-generic değerlendirme, sunulan kareye bağlı metin, statik alternatif, medya incelemesi ve onay koruması desteklenir. Dashboard veya editoryal işlerde sinema zorunlu değildir. Rehber, sözleşme, mock ve çalışan araçlar ayrı tanımlanır.

## H. Birlikte kullanım

24 native istemin tamamı gözlendi:10 pozitif activate,8 negatif inactive; altı belirsizde 5 investigate/1 inactive. Strict 23/24 mimari uyuşmazlığı ve negatif 5/8 tam skill okuması saklanır. Yerel, standart ve formal modlarda üç gerçek uygulama bağımsız dosya/tarayıcı incelemesinden geçti. Formal örneğin G1/G2 bağımsız kanıtları ayrıca kabul edildi; builder'ın tarihsel pending durumu yeniden yazılmadı. Bunlar sentetik örnek kapsamıdır; genel release otoritesi değildir.

## I. Sınırlar

Fiziksel cihaz/Safari/GPU, tam manuel WCAG, saha performansı, üretim framework entegrasyonları ve gerçek AI medyasında semantik süreklilik doğrulanmadı. Node 20/Python 3.10 hedefleri tam sürüm matrisi olarak çalıştırılmadı; yürütülen sürümler kayıtlardadır. Tarihsel snapshot'lar son dar sertleştirmelerle aynı baytlar gibi sunulmaz.

Higgsfield girişi ve tek 0,125 kredi onayı tamamlandı. Aynı UUID ile desteklenen gönderim/makbuz çağrıları zaman aşımına uğradı; varlık ekranında 0 görsel gözlendi. Gerçek ücret, kabul edilen iş ve çıktı doğrulanamadı. Yeni UUID, API faturası veya ek satın alma kullanılmadı; aynı izin tekrar istenmez. [Canlı durum](evidence/higgsfield/status.json) bu ayrı açığı korur.

## J. Kullanım ve teslim

Skill tek başına `$10k-websites` ile; birlikte kullanım `$10k-websites $engineering-core` ile seçilir. Kaynak, kurulu kopya ve ZIP eşitliği kurulum/paket makbuzlarından doğrulanır; eski kurulum yedeği saklanır. Son faz ve arşiv kimliği, bu paket dışındaki `10k-websites-completion.json` ve paket makbuzunda kapanır. Dış yayın/dağıtım yapılmadı. Açık kalan canlı hizmet veya proje özelindeki doğrulamalar başarılı diye etiketlenmez.
