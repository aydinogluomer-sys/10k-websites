# Provider discovery status

Public documentation was inspected on 2026-10-26. That documentation-only pass did not authenticate an account, test generation/cancellation, install a connector or upload references. Later signed-in website observations are recorded separately below.

| Surface | Publicly documented interface | This package |
|---|---|---|
| OpenArt | Official MCP/CLI with account OAuth and account credits; official CLI article says no public conventional API/API keys | Generic contract and offline mock only; no invented REST adapter |
| Higgsfield | Official asynchronous API and MCP; model-specific request schemas and console credentials | Generic contract and offline mock only; no live credential/API integration |
| User photos/video | Authorized local source assets | Local hash/header inspection, FFmpeg review and browser demo paths |

Sources: [OpenArt MCP/CLI](https://openart.ai/mcp/), [OpenArt CLI interface](https://openart.ai/blog/openart-cli-generate-images-and-video-from-terminal/), [Higgsfield API overview](https://docs.higgsfield.ai/docs), [Higgsfield billing distinction](https://higgsfield.ai/creator-hub/help-center/integrations/what-is-the-higgsfield-api).

For future OpenArt use, discover the actually connected MCP tools or installed CLI's current interface, then confirm workspace, available models and the selected authorization/entitlement. For Higgsfield, respect whether the user selected their existing subscription or separate API billing. Public documentation availability is not proof of account entitlement. Documentation observed different API credential examples across pages, so do not invent a universal mapping. Website-plan/MCP credit billing and API billing can differ; record the chosen surface's actual unit and balance separately.

User preference recorded on 2026-10-26: Higgsfield through the existing subscription, maximum visual quality, no numeric monetary budget and no separate API billing. This authorizes bounded work for the present brief within the existing membership; it does not authorize buying credits/plans or enabling paid overage. The connector catalog inspection on that date found Higgsfield available but not installed/connected, and no OpenArt result; neither observation exhausts future tool availability. Subsequent use of the signed-in website's own WebMCP tools required no connector installation.

## Later website observations

The user personally signed in and explicitly approved one Soul Cinematic image consuming 0.125 existing Higgsfield credits. The prepared prompt, enhancement setting, ready state and 0.125-credit quote were observed again on 2026-10-29. The website exposed draft reading/configuration and submission tools. This proves those observed surfaces, not every model capability or a live API adapter.

Same-request submission/receipt checks repeatedly timed out. The last observed Assets page showed Assets 0 / Images 0 and no returned generated media; this is not a billing receipt or proof that no charge occurred. No new request ID, paid retry, credit purchase or API credential was used. Actual charge, accepted job and generated asset remain unverified in [the live status record](evidence/higgsfield/status.json). Exact one-generation user approval persists; it must not be requested again merely because transport failed.

An unavailable connector does not justify installing one, uploading client references or starting a subscription without scope/authorization. The skill continues with existing media and offline mechanisms. Paid retries and unknown-cost submission outcomes need explicit reconciliation as described in [media production](../references/media-production.md).
