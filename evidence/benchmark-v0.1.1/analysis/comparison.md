# Kör karşılaştırma — açıklayıcı pilot

20 hücre tamamlandı: **16 gerçek site**, **4 çıktısız süre hatası**. Tüm 20 yargı, kollar açılmadan önce hash ile kilitlendi. Kalite eksikleri ve kısmi çıktılar korunur.

Her hücrede tek deneme vardır. Aşağıdaki medyanlar gözlenen ordinal puanları özetler; eksik yaratıcı/UX gözlemleri sıfır yapılmaz. Teknik 0, çıktısız hücre için kilitlenmiş değerlendirmedir. Dört boyuttan toplam puan veya kazanan üretilmez.

| Kol | Çıktı / deneme | Yaratıcı medyan (n) | UX medyan (n) | Teknik medyan (n) | Kanıt medyan (n) |
|---|---|---|---|---|---|
| Temel model | 4/5 | 3 (4) | 2–3 (4) | 3 (5) | 4 (5) |
| Anthropic frontend-design | 4/5 | 3 (4) | 4 (4) | 4 (5) | 4 (5) |
| 10k-websites | 5/5 | 3 (5) | 3 (5) | 4 (5) | 4 (5) |
| 10k-websites + engineering-core | 3/5 | 3 (3) | 3 (3) | 4 (5) | 4 (5) |

## Hücreler

| Kimlik | Brief | Kol | Sonuç | Yaratıcı | UX | Teknik | Kanıt |
|---|---|---|---|---|---|---|---|
| B01 | product | 10k-websites | OUTPUT_READY | 3 | 3 | 4 | 4 |
| B02 | industrial | 10k-websites | TIMEOUT_OUTPUT | 3 | 3 | 4 | 4 |
| B03 | editorial | Anthropic frontend-design | TIMEOUT_OUTPUT | 3 | 3 | 4 | 4 |
| B04 | product | Temel model | OUTPUT_READY | 3 | 2 | 3 | 4 |
| B05 | product | 10k-websites + engineering-core | TIMEOUT_OUTPUT | 3 | 3 | 4 | 4 |
| B06 | preservation | 10k-websites | TIMEOUT_OUTPUT | 3 | 4 | 4 | 4 |
| B07 | industrial | 10k-websites + engineering-core | FAILED | — | — | 0 | 1 |
| B08 | preservation | Anthropic frontend-design | TIMEOUT_OUTPUT | 3 | 4 | 4 | 4 |
| B09 | preservation | 10k-websites + engineering-core | TIMEOUT_OUTPUT | 3 | 4 | 4 | 4 |
| B10 | dashboard | 10k-websites | TIMEOUT_OUTPUT | 3 | 3 | 3 | 4 |
| B11 | editorial | 10k-websites | RATE_LIMITED | 4 | 3 | 4 | 4 |
| B12 | editorial | Temel model | FAILED | — | — | 0 | 1 |
| B13 | product | Anthropic frontend-design | TIMEOUT_OUTPUT | 3 | 4 | 4 | 4 |
| B14 | dashboard | Anthropic frontend-design | FAILED | — | — | 0 | 1 |
| B15 | editorial | 10k-websites + engineering-core | TIMEOUT_OUTPUT | 4 | 3 | 4 | 4 |
| B16 | dashboard | 10k-websites + engineering-core | FAILED | — | — | 0 | 1 |
| B17 | preservation | Temel model | TIMEOUT_OUTPUT | 3 | 4 | 4 | 4 |
| B18 | dashboard | Temel model | RATE_LIMITED | 3 | 2 | 3 | 4 |
| B19 | industrial | Temel model | OUTPUT_READY | 3 | 3 | 4 | 4 |
| B20 | industrial | Anthropic frontend-design | OUTPUT_READY | 3 | 4 | 4 | 4 |

## Yorum sınırları

- One trial per brief/arm; ordinal observations with explicit missingness, no aggregate quality score.
- Delivery counts and conditional medians are descriptive, not causal efficiency or general superiority.
- Ten time-limited and two account-limited partial sites are retained; only four authoring processes completed normally.
- Shared-host memory/paging/disk pressure, early evidence staging I/O, account windows and Chrome patch drift confound comparison.
- Observer failures/retries did not regenerate model outputs; B11 frozen review inputs were restored from exact archived hashes.
- Historical pre-fix admission/publishing harness versions were not separately saved; exact prompts/invocations and frozen builder helpers remain.
- The same configured model was requested; no separate server-resolved model ID or complete dollar cost was returned.
- Final contract-validation/provider-boundary hardening differs from the frozen measured skill; it is not credited retroactively.
- Skill-read commands document visible reads, not all injected catalog exposure or unobserved model internals.
- No award, production conformance, physical-device coverage, field performance or paid-media result is inferred.

Somut bulgular ve gerçek skill-okuma komutları comparison.json içinde; özgün yargılar blind-review.json içinde tutulur. Otomatik tarayıcı kontrollerinin geçmesi, bağımsız odak/layout bulgularını ortadan kaldırmaz.
