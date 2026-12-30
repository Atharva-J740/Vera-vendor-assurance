# Test verification — Vera 1.1.0

- Verification date: 30 December 2026
- Environment: Node.js 22.23.1; native Node test runner
- Command: `npm test`
- Result: **46 tests passed, 0 failed, 0 skipped**

The suite covers five end-to-end engine scenarios, document extraction and validation, jurisdiction patterns, case-insensitive names, identity conflicts, registry updates, duplicate and bank-token matching, stage events, audit masking, complete report markup, the Solution Guide and candidate attribution.

`npm run build` succeeded and produces the root `index.html` from the modular sources. The tests verify engine logic and rendered HTML with a minimal DOM test environment; they do not constitute a browser automation, visual layout, penetration-testing or production compliance certification.

Before submitting the hosted version, run all five scenarios in a fresh browser, expand the audit checklist, inspect comparison evidence, verify run history after refreshing, and inspect exported JSON/CSV.
