# 10K Websites — Creative Web

An independent Codex skill for distinctive websites, complete visitor journeys, responsive composition, purposeful motion and preserving accepted design. Özgün web tasarımı ve doğrulaması için bağımsız bir skill.

**0.2.0 is an audit-remediation candidate. Required evaluations and independent acceptance are still pending.** Mechanical tests do not establish an award, a 98/100 score or general creative superiority.

## Use

```text
$10k-websites
Create a website for this brand. Inspect supplied content and accepted design,
complete the visitor task, then report actual browser/visual checks and gaps.
```

Birlikte kullanım: `$10k-websites $engineering-core`. The web skill neither imports nor requires engineering-core; each remains separately installed. Read only references relevant to the actual task. Cinematic, business/services, editorial/portfolio, product, dashboard, enhancement and read-only audit have explicit compatible mode IDs.

## Start and verify

[Five Turkish/English tasks and installation](docs/quickstart.md) · [Scope-aware verification](docs/verification.md) · [Current acceptance status](docs/current-status.md)

```sh
python scripts/environment.py
python scripts/verify.py --out /absolute/new-report-directory
python scripts/build_bundle.py --out /absolute/new/10k-websites.zip
```

The full repository contains archived experiments and reference projects. Install the selected lightweight ZIP using your environment's supported skill mechanism. The package does not automatically install dependencies, buy media, generate paid content or deploy anything. Optional maintainer dependencies are declared in `requirements-dev.txt`. Missing optional capabilities are reported separately, never as completed tests.

Python 3.12 and Node 22 remain compatibility targets in the configured matrix; configuration is not a completed run. The current status identifies actually tested versions and outstanding cells. No unobserved minimum-version or device conformance is certified.

## Inspect actual artifacts

- [Three original reference projects](https://github.com/aydinogluomer-sys/10k-websites/tree/main/examples/showcases) have separate briefs, local code and task evidence. Authored references are not fresh benchmark trials.
- [React SSR/lifecycle integration](https://github.com/aydinogluomer-sys/10k-websites/tree/main/examples/framework-react) exercises real hydration, StrictMode cleanup and route remounts.
- [Reviewable original pilot](https://github.com/aydinogluomer-sys/10k-websites/tree/main/evidence/benchmark-v0.1.1) retains sixteen HTML artifacts, screenshot states, briefs, judgments and hashes; four missing outputs remain missing.
- [Prospective repeated evaluation](https://github.com/aydinogluomer-sys/10k-websites/tree/main/evals/repeated-v0.2) is separate from historical observations.

[Research and licenses](docs/research/source-matrix.md) distinguish fifteen source/skill snapshots across thirteen repositories. This original implementation is not an official Metics Media release and does not bundle protected upstream engines.

Historical account/approval/request records never authorize a new request, purchase or publication. Unknown provider outcomes stay unknown. [Compatibility and migration](docs/releases/0.2.0.md) describes the candidate without claiming outstanding acceptance is complete.
