# Design system and approved decisions

Read before broad implementation or extraction from an existing site.

## Extract first

Inspect existing CSS/custom properties, theme files, components, responsive rules and rendered states. Use code plus computed styles rather than deriving every token from a screenshot. Identify semantic colors, typography, spacing, grids, radii, borders, shadows/elevation, motion timing, focus and interaction states. Preserve dark/light variants only when relevant. Note conflicts and uncertainty rather than declaring the most common value canonical.

The optional browser collector records selected computed styles and geometry; it is an extraction aid, not a complete automatic design-system inference engine. Compare findings to source definitions and intentional overrides.

## Contract

Use one master `DESIGN.md` with structured tokens, plus explicitly scoped component/page overrides. Tokens refer to semantic roles (`surface`, `text-muted`, `action-primary`) rather than scattering raw values. Keep scale and role separate. Record body/display type, line heights, readable measures, responsive type bounds, grid and content gutters, interaction feedback, focus, disabled/loading/error states and motion reductions.

For major scenes use `contracts/creative.schema.json`; for rendered snapshots and locks use `contracts/snapshot.schema.json`. These are independently versioned domain documents. Validate actual instances with `scripts/quality.py validate`; the script implements only this project's contracts, not arbitrary JSON Schema.

## Responsive composition

Compose phone and intermediate layouts intentionally. Reorder only when semantic reading/focus order remains correct. Art-direct media crops and focal points. Specify text placement over changing imagery, safe regions, minimum readable holds and fallbacks. Test 320, 390, 768, 1024, 1440 and 1920 CSS px where relevant, plus content-driven intermediate widths. Device width alone does not model touch, DPR, CPU, network or actual phone decoding.

## Decision locks

Separate `proposed`, `reviewed`, `approved` and `deployed` baselines. Each approved lock records ID, description, source/authority, version, allowed/forbidden transformations, dependencies and verification method. For example, “footer content/order unchanged during hero typography edit” can be checked through section/text snapshots and browser evidence.

A new direction is a recommendation until user authority accepts it. Current user requests can supersede only their affected locks; record the reason/source without repeatedly asking for already granted authority. Do not “improve” unrelated approved surfaces. When authority is unclear for a consequential conflict, surface that exact conflict while continuing unaffected work.
