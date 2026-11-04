# Bounded 25-case adversarial campaign

This original suite exercises the 25 scenarios in the parent registry with changed artifact bytes, existing tooling, delayed-frame and provider boundary injection, real local Edge playback/interactions, and a separately evaluated fresh native-agent batch. `results.json` is the compact latest result. Full raw evidence is in the adjacent `10k-websites-evidence/campaign/` deliverable, outside the installed skill's file budget.

The tested inputs live in `inputs/`. `oracle.json` belongs to the evaluator and is withheld from the fresh native project. `actions/` holds actual agent-produced artifacts; `behavior-evaluation.json` records the independent evaluator's observations of those artifacts and the raw tool trace. The input, implementation, oracle and produced artifact hashes are recorded separately. A passed result means the stated bounded observation held; it is not a claim about every future website or a physical device.

Reproduce the local tool/browser portion from a workspace with existing Python, Node, FFmpeg/ffprobe, Playwright and Chromium/Edge:

```powershell
python outputs/10k-websites/evals/campaign/prepare_inputs.py --sequence-dir work/campaign-source-sequence-replay
node outputs/10k-websites/evals/campaign/browser-campaign.mjs outputs/10k-websites-evidence/campaign/replay
python outputs/10k-websites/evals/campaign/run_campaign.py --out outputs/10k-websites-evidence/campaign/replay
```

`PLAYWRIGHT_MODULE` and `BROWSER_EXECUTABLE` select already installed tools; the original run used the bundled Playwright and desktop Edge. On restricted Windows, the browser may require the execution tool's normal sandbox approval so its temporary profile can be created. No package is downloaded. The recorded native execution uses the existing configured Codex model and ChatGPT login, disables other skill copies for that process, strips API-key environment variables, and does not change global settings. Its native runner and complete isolated-project snapshot are retained with the raw evidence. Replaying native inference is an account operation, not an offline unit test.

The continuity input is an original silent four-second primitive film: both endpoints are the same blue rectangular four-port part; interior frames become an orange circular three-port part. The nine samples, all-48-frame contact sheet, real browser playback-to-end telemetry and session recording expose the interior substitution. The campaign evaluator inspected the rendered contact sheets; the root reviewer independently confirmed the same semantic change.

The WebGL case uses an original small real browser fixture and `WEBGL_lose_context` with SwiftShader. It proves that fixture's actual event/fallback/recreation behavior; it does not certify physical GPU recovery or supply a general WebGL engine. The overflow case invokes the shipped browser verifier at 320, 390, 768, 1024, 1440 and 1920 CSS px with both motion preferences. The 740px minimum-width mutation fails at narrow widths while the unchanged controls pass. The lifecycle case counts owned listeners, callbacks, RAF and timers over repeated real browser mounts; it does not measure garbage collection or native decoder memory.

Provider tests are offline controls, the Lighthouse score is explicitly synthetic supplied adversarial data, and the repeated-card detector is campaign-local. There are no paid calls, live provider claims, real testimonials, real secrets, external publication, field performance, physical devices or statistical superiority claims. The fresh behavior subject handles twelve cases in one isolated process; these are twelve observed case decisions, not twelve independent trials. Earlier unit-mechanism results are retained as supporting context and never relabeled agent behavior.
