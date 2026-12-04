# Independent final installer delta acceptance

Decision: **ACCEPTED_WITHIN_BOUNDED_SCOPE**. No actionable finding in this delta. INSTALL-01 remains fixed for current installer SHA `2266040487f8dfdb4e4d116e4e54e275882b775659cda3add44bb3ec20a18e7b`; current test SHA is `b72a2da9f57962e87ff3fbdeb9403c3c4f6dee8bc916d943dd0457b9f6c095f3`.

The new production packed-byte limit is **83,886,080 bytes (80 MiB)**. One opened archive stream reads at most that limit plus one byte. Oversize rejection occurs before hashing, ZIP parsing, target inventory or mutation. For accepted input, hashing and `BytesIO` parsing continue to use the same captured byte buffer.

## Direct bounded evidence

- Two targeted current unit tests passed: oversize rejection and the existing archive-path replacement identity regression. The actual command output is `targeted-unit-tests.log`; the whole nine-test suite was not repeated by this review.
- An independent valid ZIP with one extra trailing byte was tested with a small patched limit. The instrumented stream recorded exactly one archive open and one read of `limit + 1`. Hashing and parsing were replaced by failure sentinels and were never reached. Existing user target bytes and backup storage remained unchanged.
- A second valid ZIP at exactly the patched size limit installed successfully and retained its approved SHA/content. This checks the strict greater-than boundary rather than rejecting equality.
- These boundary probes use small fixtures and patched limits, not a claimed real 80-MiB allocation test. The production constant and bounded read expression were inspected directly.
- The install body from target selection through staging, backup and rollback; the entire restore function; and ZIP member/manifest validation have identical ASTs to retained source SHA `1ffd9bf6171b9979369fa2bf3b2c7895ec196728a54ce83360c653683f7d1f3a`. That comparison source is honestly the pre-buffer-fix record. The later accepted same-buffer behavior is directly inspected and exercised here, not reconstructed as historical bytes.

Current installer/test copies are sealed in `source-snapshot/`. Before/after hashes match in `probe-results.json`; this reviewer made no candidate edits. All previous reports, raw fixtures and closure records remain unchanged.

Limits: acceptance covers the packed-byte-limit delta and retained byte-identity/rollback assumptions only. Whole-source matrix, current integration, human/device/AT tasks, live experiments and release acceptance remain separate. No browser, model, global installation, GitHub operation or delegation was used. No authentication, hostile-local-actor or crash-recovery guarantee is claimed.

### Execution Summary

Policy: engineering-core  
Risk: Moderate  
Status: VERIFIED  
Changed: Independent review artifacts only.  
Verified: Two targeted tests, oversize/exact-size independent boundary probes, single bounded read, and unchanged validation/rollback ASTs.  
Limitations: Bounded delta acceptance; whole-release verification is separate.
