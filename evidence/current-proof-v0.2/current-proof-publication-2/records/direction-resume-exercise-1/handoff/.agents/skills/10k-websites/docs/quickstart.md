# First task / İlk görev

This skill helps an agent make and verify a website. It does not install a framework, buy media or deploy anything. Start with one visitor action and supply the existing code, approved assets and actual content. The five examples below work in English or Turkish; choose the relevant mode instead of loading every reference.

## Prepare the environment

From the full checkout or lightweight bundle:

```sh
python scripts/environment.py
python scripts/verify.py --out /absolute/new-verification-directory
```

Python 3.12 and Node 22 are compatibility targets in the configured CI matrix; configuration alone is not an executed test. Consult the current verification receipt for versions actually run. Pillow, FFmpeg/ffprobe and Playwright/browser are separate capabilities. An unavailable optional tool does not prevent an unrelated content or layout task. The discovery command never installs anything. Maintainers who need the optional test dependencies may explicitly install `requirements-dev.txt` in their chosen isolated environment.

For a fresh local preview of the existing runtime example:

```sh
python -m http.server 5173 --bind 127.0.0.1
```

Open `http://127.0.0.1:5173/examples/runtime-demo/`. This is a technical fixture, not an aesthetic showcase. Full design references and their briefs are in the repository's [showcase projects](https://github.com/aydinogluomer-sys/10k-websites/tree/main/examples/showcases).

## Install only the reusable skill

Follow the current environment's supported skill management, described in [official OpenAI documentation](https://learn.chatgpt.com/docs/build-skills). Managed environments may have their own locations and policies; this repository does not impose one global installation path.

The full Git repository contains heavyweight evidence. To prepare a small, exact installable folder, first build outside the source tree:

```sh
python scripts/build_bundle.py --out /absolute/new/10k-websites.zip
```

The ZIP includes its own `BUNDLE-MANIFEST.json`; historical accounts, approvals, raw experiment records and large design projects are excluded. Preview the selected inventory before using your environment's installer. If a skill with this name already exists, preserve its user changes and backup before replacing it. An accepted installation is usable on the next turn according to the environment's skill discovery; verify that `$10k-websites` is available there. Do not install the full repository with an unfiltered directory copy.

For an explicit local target supported by your environment, the bundled helper starts with a read-only preview:

```sh
python scripts/install_bundle.py --archive /absolute/new/10k-websites.zip --target /approved/skills/10k-websites
```

Read `archive_sha256` and `existing_inventory_sha256` in that result. Apply a reviewed archive using its exact SHA; replacing an existing folder also requires the preview's exact current inventory SHA. Choose an existing backup directory on the same volume **outside the actual skill discovery tree**, so a staged or backup `SKILL.md` cannot become a duplicate active skill:

```sh
python scripts/install_bundle.py --archive /absolute/new/10k-websites.zip --target /approved/skills/10k-websites --apply --expected-sha256 ARCHIVE_SHA --replace-exact CURRENT_INVENTORY_SHA --backup-root /approved/skill-backups --discovery-root /approved/skills
```

Omit `--replace-exact` only for a target that does not exist. If your environment discovers from a broader ancestor, supply that actual root. The helper rejects backups inside it, stale conflict hashes, changed archives and unsupported path aliases; it never chooses a global install location. Preserve the returned backup path and adjacent receipt. To restore, first preview the current installation to obtain its current inventory SHA, then:

```sh
python scripts/install_bundle.py --restore /approved/skill-backups/10k-websites-backup-ID --target /approved/skills/10k-websites --apply --replace-exact CURRENT_INVENTORY_SHA --discovery-root /approved/skills
```

Restore checks the original backup identity and target and preserves the displaced newer installation outside discovery. A backup edited after installation is rejected. Archive hashes bind bytes; they do not establish the archive publisher's trust or replace environment permissions.

## Five bounded tasks

| Mode | Turkish / English request | Inputs | Expected result and check |
|---|---|---|---|
| Cinematic | `$10k-websites Bu ürünün kullanımını anlatan bir sayfa yap; video yokken de CTA çalışsın.` / `Explain this product in a cinematic page with a complete static alternative.` | Verified product facts, licensed/local media if available, visitor action | Full narrative and useful static composition; reverse/rapid scrub, reduced motion, missing media and keyboard CTA checked |
| Product | `$10k-websites Malzeme seçimini ürün önizlemesi ve teklif formu boyunca koru.` / `Keep material choice consistent in preview and quote form.` | Product options, price/availability sources, real submission capability or explicit local-only scope | Selection stays visible in context and reaches confirmation; unsupported backend success is not invented |
| Dashboard | `$10k-websites Satır işlemi, hata ve tekrar deneme sırasında odağı koruyan bir panel yap.` / `Build a dashboard with reliable focus through actions, errors and retries.` | Representative data/states, primary operator task, density limits | Reachable loading/empty/error/retry/disabled/success states, coherent focus and density at target viewports |
| Enhancement | `$10k-websites Yalnız bu bölümü düzelt; onaylı footer ve görselleri koru.` / `Fix only this section and preserve the approved footer and assets.` | Existing project, accepted baseline, exact requested change | Scoped correction with source/asset and browser comparisons; unrelated baseline unchanged |
| Audit | `$10k-websites Bu sayfayı görsel ve kullanıcı görevi açısından incele; kodu değiştirme.` / `Review the visual composition and user journey without changing code.` | Runnable page, brief, expected actions | Location/state/impact findings with evidence; no unauthorized redesign or external action |

Use `$10k-websites $engineering-core` only when both are selected for the task. Engineering-core remains optional and independently installed. No historical user approval in this repository authorizes a new media request, purchase, publication or account operation.

## Keep the result reviewable

Record the expected visitor task, tested routes/states/locks/assets, actual checks and remaining gaps in the project's existing evidence. A passing health capture alone does not verify the requested journey. See [verification](verification.md) for scope-aware commands and [current status](current-status.md) for the latest accepted evidence.
