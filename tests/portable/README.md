# Current portable independent tests

Run from any checkout/export location:

```sh
node --test tests/portable/independent.test.mjs
```

This is a separately identified current view of the original independent test. Only two relative import prefixes changed. `provenance.json` binds both byte identities and the original commit; assertions and historical files are unchanged. Its successful current execution is new evidence, not a rewrite of the old execution receipt.

The old `repro.mjs` intentionally demonstrates pre-fix defects and is historical, not a passing current acceptance test. `finalize-evidence.mjs` rewrites an old run and must not be executed to create current proof. Current boundary acceptance uses the portable independent test above plus `tests/runtime/*.test.mjs`. Neither command contacts a provider or uses a historical user's approval.
