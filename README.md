# 10K Websites Creative Web

Özgün, bağımsız bir Codex skill’i: yaratıcı yön, tam sayfa anlatısı, tasarım sistemi, mobil kompozisyon, amaca uygun hareket, medya sürekliliği ve onaylı tasarımın korunması.

Metics Media'nın 10k-Websites kaynakları dahil 13 depodaki 15 kaynak/skill snapshot'ı incelendi; özgün uygulama yazıldı. Bu paket resmî Metics Media sürümü değildir ve lisansı belirsiz upstream motor kodunu içermez. Kaynak/revizyon/lisans ayrıntıları [araştırma matrisinde](docs/research/source-matrix.md).

## Kullanım

Kurulu skill’i bir sonraki mesajda `$10k-websites` ile seç. İki skill birlikte kullanılacaksa örnek:

```text
$10k-websites $engineering-core
Bu ürün için özgün, erişilebilir ve hızlı bir web sitesi oluştur.
Önce mevcut marka ve tasarım kararlarını incele. Eksikleri ayrı ayrı bul,
düzelt ve ilgili tarayıcı/görsel kontrolleri çalıştır.
```

Tek başına `$10k-websites` de çalışır. engineering-core yüklenmez, çağrılmaz, değiştirilmez veya bağımlılık olarak aranmaz. Birlikte seçildiklerinde web skill’i alan uzmanlığı ve kanıt üretir; engineering-core kendi mühendislik sürecini yürütür. Ayrıntılar [birlikte kullanım sözleşmesinde](references/co-use.md).

Yeni siteler, mevcut siteye sınırlı iyileştirme ve yalnız görsel inceleme ayrı akışlardır. Her sayfaya video/3D/scroll efekti eklenmez. Dashboard, editoryal, portfolyo, ürün ve sinematik deneyimler içeriklerine göre tasarlanır.

## Yerel kurulum ve doğrulama

Bu klasörün tamamı kullanıcı skill dizininde `10k-websites` adıyla bulunmalıdır; yeni bir kopya mevcut skill’i sessizce ezmemelidir. Oluşturulduğu ortamda hedef `~/.codex/skills/10k-websites` dizinidir. Kurulumdan sonra bir sonraki mesajda kullanılabilir. Başka bir ortamda o ortamın belgelenmiş skill dizinini kullan.

Çekirdek testler ücretli servis gerektirmez. Python 3.10+, Node 20+; PNG karşılaştırması için Pillow, medya incelemesi için FFmpeg/ffprobe, gerçek tarayıcı için mevcut Playwright ve Chromium kullanılır. Paket bunları otomatik kurmaz. Komutlar ve sınırlar [araç rehberinde](references/tooling.md).

## Kanıt ve sınırlar

[Güncel durum](docs/current-status.md), [nihai uygulama raporu](docs/final-report.md) ve [eksik/düzeltme listesi](docs/gap-register.md) gerçekleşen işi, testleri ve açık doğrulamaları ayırır. Sentetik fixture testleri sanatsal üstünlük, Awwwards ödülü, gerçek cihaz performansı veya canlı medya sağlayıcısı sertifikası değildir. Kontrollü karşılaştırmalı benchmark protokolü vardır; yapılmayan deneyler sonuç gibi sunulmaz.
