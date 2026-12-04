# Faz 1 — birim durumu ve devir

- Birim: `direction-resume-exercise-1`; sahip/tek yazar: `/root/direction_slice_builder`.
- İşlem: uygulama. Risk: Moderate. Mod: engineering-core Formal Spec Team Mode kapsamında sınırlı ilk dilim; orchestrator ve bağımsız kabul parent sorumluluğunda.
- Yetki: yeni özel klasörde iki öneri; canonical repo ve tüm örnekler salt okunur. Yeni benchmark kolu değildir.
- Kaynak kimliği: `work/github-push/10k-websites` mevcut canonical skill; Git/branch/HEAD bu birimde görev gereği incelenmedi. Kaynak asset kimliği gerçek SHA256 ile manifestte bağlanacak.
- Durum: IMPLEMENTED. Eylem: NOT_RUNTIME_VERIFIED. Çalışan checkpoint: yok. Yön seçimi: yok. Faz 2: yazılmadı. PHASE_VERIFIED veya RELEASE_VERIFIED iddiası yok.
- Bütçe: bir uygulama geçişi, en fazla bir kanıtlı çevrimdışı düzeltme; görsel iterasyon yok. Sunucu/tarayıcı/ağ/paket/CLI model çağrısı yok.
- Okunan görev kaynakları: `original-audit.md` madde 10 ve 33; canonical `SKILL.md`, creative-direction/design-system/implementation/quality/co-use referansları; skill-creator ve engineering-core Formal Spec / verification / collaboration rehberleri. Önce yanlış konumdaki immutable `outputs/10k-websites` skill metni okundu; asset ve uygulama için kullanılmadı. Parent canonical yolu düzeltti.
- Eserler: `brief.md`, `proposals.md`, `proposals/A/{index.html,style.css,app.js,assets/rotor.svg}`, `proposals/B/{index.html,style.css,app.js,assets/rotor.svg}`, `verify-offline.py`, `offline-checks.json`, `phase1-source-manifest.json`.
- Gözlenen ilk kontrol: `python verify-offline.py` — 24 çevrimdışı kontrol PASS; iki `node --check` exit 0; dosya/etiket başvuruları mevcut; iki SVG tam kaynak hash'iyle eşit; altı özgün bağlantı koordinatı ve tek merkez sınırı doğrulandı. Bu sonuç gerçek DOM, dosya indirme veya render PASS'i değildir.
- Tek çevrimdışı düzeltme: kaynak CSS incelemesinde A'nın sınırlandırılmamış doğal görsel yüksekliği ve çok dar başlık ölçüsü, uzun Türkçe başlıkla masaüstü ilk dilimi gereksiz uzatma riski taşıyordu. A'da başlık ölçüsü genişletildi, masaüstü ürün yüksekliği sınırlandı; aynı ürün-önizleme yükseklik bütçesi B'de de daraltıldı. `object-fit: contain` ve telefonun doğal 4:3 oranı korundu. Bu kaynak temelli önlemdir; gerçek viewport kabulü değildir. Başka estetik/davranış iterasyonu yapılmadı.
- Son kontrol: aynı çevrimdışı komut son dosyalarda yeniden çalıştırılacak; güncel kanıt `offline-checks.json`, gerçek SHA256'lar `phase1-source-manifest.json` içindedir. Manifest kendisini ve türetilmiş kontrol raporunu hash listesine almaz; kendi kendine bağlı hash döngüsü yoktur.
- Sonraki adım: parent A/B'yi gerçek tarayıcıda render eder ve kullanır; indirilmiş `.txt` içeriğini karşılaştırır; bir yönü bağımsız seçip gerçek kaynak/asset/ilk dilim eylem checkpoint'ini bağlar. Sonra yalnız seçilen dosyalar + checkpoint + brief taze bağlama verilir. Bu builder burada durur.
- Açık sınırlar: Creative Quality UNOBSERVED; UX Quality NOT_RUNTIME_VERIFIED; Technical Quality yalnız çevrimdışı kanıt; Verification Confidence tarayıcı ve bağımsız kabul bekliyor. Manuel ekran okuyucu, fiziksel telefon, zoom/reflow ve media-missing gözlemleri NOT_RUN.
- Durdurma koşulu: ilk uygulama + varsa tek somut çevrimdışı düzeltme bittiğinde; tarayıcı kabulü ve faz 2 bu bağlamda yapılmaz.

Bu dosya yalnız bu birimin devir kaydıdır. Parent'ın ana requirement/finding ledger'ını veya gerçek checkpoint'ini ikame etmez.
