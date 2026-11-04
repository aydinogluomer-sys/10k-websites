# Eksikler, düzeltmeler ve açık doğrulamalar

Kaynak kod incelemesi 25 Ekim 2026'da yapıldı; özgün uygulama ve yeniden kontroller 29 Ekim'de sürdürüldü. Aşağıdaki düzeltmeler **bu yeni skill'e** aittir; upstream depolarına yama gönderildiği veya tüm olası eksiklerin tüketildiği iddia edilmez.

| ID | Tespit | Bu paketteki çözüm | Kanıt / sınır |
|---|---|---|---|
| UP01 | Sağlayıcı/hosting/statik motor zorunluluğu | Bağımsız modlar, mevcut stack, vendor-neutral sözleşme | Çekirdek yerel testler bağımsız; canlı sağlayıcı bağlanmadı |
| UP02 | Her siteye zorunlu sinema | Editoryal, ürün, dashboard, enhancement, audit modları | Dashboard ileri uygulama planı ve dört modlu tarayıcı fixture'ı |
| UP03,06 | Listener/frame callback yaşam döngüsü | Sahipliği belirli dispose ve kurulum hatası rollback | Runtime unit, bağımsız negatif test ve gerçek Edge probe |
| UP04 | GPU kaynak/context-loss boşlukları | Koşullu Three.js/R3F ownership/fallback rehberi | Gerçek GPU/context-loss entegrasyonu **açık**; genel WebGL motoru eklenmedi |
| UP05 | Responsive medya değişiminde eski kaynak | `emptied`/refreshMedia ile eski callback iptali ve yeniden yükleme | Yerel replacement testi geçti; gerçek mobil kaynak seçimi proje bazında doğrulanmalı |
| UP07 | Masaüstü FPS'nin mobil kontrole taşınması | Kare sayısı yerine sunulan `mediaTime` ile eşleme | Ters/hızlı seek ve gerçek frame telemetry; çoklu gerçek mobil varyant testi açık |
| UP08 | Tek 3.5:1 eşiğinin AA gibi yorumlanması | Normal/large/non-text ayrımı ve çalışan opak renk çifti aracı | Normal metinde #7b7b7b/beyaz başarısız; large koşulunda başarılı; tam WCAG denetimi değil |
| UP09 | Dar viewport ve baseline kapsamı | Altı genişlik, iki motion tercihi, kontrollü snapshot/PNG farkı | Gerçek Chromium fixture matrisi ve negatif kontroller; fiziksel cihaz değil |
| UP10 | Onaylı tasarım/dependency koruması eksik | Ayrı candidate/approved/deployed, dar değişiklik yetkisi, dependency closure | Footer/sıra/copy/asset/tolerans/mask mutasyon testleri |
| UP11 | Test sırasında örtük dependency kurulumu | Var olan araçları keşfet; eksikse açık INCONCLUSIVE | Çekirdek testlerde kurulum/ağ/ücret yok; sürümler raporda |
| UP12 | Yapısal kontrolün activation/kalite gibi sunulması | JSON raporları, activation dataset/scorer, ayrı bağımsız deney | Agent routing ile native Codex discovery ayrı; 20 hücreli karşılaştırmalı pilot ve kör inceleme tamamlandı, sonuçlar ve sınırlamalar ayrı raporlandı |
| DS01 | Katı estetik yasak/minimum hareket sayısı | Bağlamsal anti-generic rubrik, bağımsız dials | Sakin editoryal/dashboard geçerli; “daha çok efekt” kalite ölçüsü değil |
| DS02 | Jeneratör/source regex'in gerçek kalite sayılması | Rendered interaction, geometri, hata, overflow kontrolleri | Browser, temporal ve uzman değerlendirme ayrı tutuluyor |
| DS03 | Birden çok orchestration/policy sistemi | engineering-core ile bağımlılıksız birlikte kullanım | Core'a import/zorunlu read/config değişikliği yok; dosya hash kontrolü |
| QA01 | Font-size değişiminin ortam drift sayılması | Font kaynak kimliği ile typography tasarım token'ları ayrıldı | Gerçek tipografi değişikliği kontrolü ve comparison raporu |
| QA02 | Kısmi HTTP206'nın tam asset hash'i sayılması | Partial response ayrı kanıt; tam hash/identity iddiası yok | 200 kontrolü ve 206 negatif fixture'ı; gerçek medya hak/kimlik incelemesi ayrı |
| QA03 | Aşırı finite sayılarda timeline taşması | Taşmaya dayanıklı convex interpolation ve time normalization | Unit + bağımsız extreme/same-direction örnekleri |
| QA04 | Geçersiz/asırı oranlardan Infinity/0 boyutu | Bounded finite pozitif integer boyutlar, mutation öncesi red | Invalid ratio/manual dimensions ve değişmeyen job/idempotency kontrolü |
| QA05 | Infinity/null ve decorated array idempotency çakışması | Plain finite JSON, cycle/accessor/non-JSON/named array red | Bağımsız reproducer + yeni regression testleri |
| QA06 | Hatalı construction sonrası listener/visibility sızıntısı | Upfront type checks, setup rollback, kapsamlı dispose | Throwing callback/scheduler ve geçersiz callback negatif testleri |
| QA07 | Deployed referansın karşılaştırılamaması | Yetki metadata'lı approved/deployed kabulü | Aynı deployed reference PASS, izinsiz footer drift FAIL |
| QA08 | Kaynak değişse bile eski test kanıtı | Kaynak hash manifestleri ve `check_evidence.py` | Değişen/kaybolan input STALE; ilgisiz dosya değişimi korunur |
| QA09 | Henüz yüklenmemiş lazy görselin bozuk sayılması | Deferred/unloaded ile tamamlanmış decode hatasının ayrılması | Sağlıklı below-fold lazy ve gerçek bozuk görsel kontrolü; yüklenmeyen medya doğrulanmış sayılmaz |
| QA10 | Image/video wrapper'larının doğrulamadan önce spread ile getter çalıştırması ve sınıf prototipini silmesi; doğrudan kind getter'ının erken okunması | Orijinal nesne üzerinde plain/finite JSON kontrolü, ardından kind normalizasyonu | 17 ilgili test geçti; bağımsız yazılan kontrol tüm üç girişte getter çağrısı 0 ve sınıf reddi kaydetti; yeni altı genişlik Edge kontrolü geçti. Tam 29 runtime turu ve bağımsız yeniden kontrol geçti; kaynak hash'leri bağlı |
| QA11 | Kaynak/skill snapshot sayısının ayrı depo sayısı gibi yazılması | 15 kaynak girdisi /13 ayrı depo ayrımı | Kaynak manifesti değişmeden tanım düzeltildi; yeni araştırma yapılmış gibi sunulmadı |

## Açık deneyler

- Higgsfield girişi tamamlandı ve tek 0,125 kredi üretim açıkça onaylandı. Aynı istek kimliğiyle gönderim/makbuz kontrolleri zaman aşımına uğradı; gerçek ücret ve görsel henüz doğrulanamadı. Ayrı API faturası veya ek satın alma yok.
- Safari/iOS, fiziksel mobil cihaz, düşük güç/GPU/context-loss ve kısıtlı ağ/decoder ölçümleri.
- Gerçek müşteri medyasında semantik ürün/insan kimliği ve orta-sahne morphing değerlendirmesi.
- Manuel screen-reader/zoom/klavye dahil proje özelinde tam erişilebilirlik denetimi; saha Core Web Vitals.
- Native 24 istemin tamamı gözlendi: strict 23/24, tek belirsiz mimari isteminin inactive/investigate ayrımı korunuyor. Negatif kararlarda 5/8 tam skill okuması ayrıca raporlanıyor. Üç gerçek eş-kullanım uygulaması ve 20 hücreli kör pilot tamamlandı; süre sınırında çıktı üretmeyen deneme başarısız olarak korunuyor.
- Taze davranış partisinde ADV19 aday/izin JSON'u araç sözleşmesine uymadı. Tooling sözleşmesini okuma ve gerçek çıktıyı validate/compare ile doğrulama yönlendirmesi eklendi; bu düzeltme ve gerçek ADV12 görsel teslimi taze ileri denemede bağımsız PASS aldı. Eski başarısız/belirsiz kayıtlar silinmiyor.

Orijinal 25 senaryoda 23 PASS,1 FAIL ve 1 INCONCLUSIVE kaydı var.13 mekanik senaryo ile 12 taze agent davranışı aynı kanıt türü olarak sunulmuyor. Gerçek WebGL context-loss/restore olayı yazılım render ortamında doğrulandı; fiziksel GPU arızası deneyi değildir. Açık deneyler başarılı diye işaretlenmez; güncel sayılar eval kayıtları ve current-status.md üzerinden izlenir.
