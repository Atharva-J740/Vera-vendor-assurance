# Vera — Vendor Assurance

**Zamp AI Solutions Analyst take-home case study · PS-2 (Vendor Onboarding)**  
Case-study submission by **Atharva Jagadale** · AI-assisted development.

Vera turns a fictional vendor submission and supporting evidence into a reproducible, explainable onboarding decision. It is a functioning workflow rather than a simulated dashboard. A newly approved vendor is added to the demo registry; submitting the same identity again is subsequently screened as a duplicate.

## Run locally

This application has no third-party runtime dependencies, API keys, or required paid service. From this directory, run:

```powershell
npm test
python -m http.server 8000 --directory dist
```

Then open `http://127.0.0.1:8000/` in a browser. Alternatively use its hosted Site when available. Browser JavaScript is required. Node 22 and Python 3.11 were used for local development. The project is browser-local: static hosting serves the files, and the browser runs the engine and stores history. No backend or external model is called.

You can also open the generated root `index.html` directly in a modern browser. From **Solution guide** in the sidebar, an evaluator can read the full in-product case study: workflow, each fixture, business rules, technical architecture, storage, testing, assumptions and known limitations. Running the guide's example buttons loads the same editable assessment form.

## Publish with GitHub Pages

The source repository is prepared for static hosting. The root `index.html` is the standalone, generated release, and `dist/` contains the editable modular source. No API keys or private hosting configuration are required.

1. Extract the source ZIP and create a GitHub repository, such as `vera-vendor-assurance`.
2. Upload the **contents** of the extracted directory to the repository root (not the ZIP itself or an extra enclosing folder). Include `index.html`, `.nojekyll`, `dist/`, `tests/`, `samples/` and the documentation.
3. In the repository settings, select **Pages → Deploy from a branch**, choose `main` and `/ (root)`, then save.
4. Wait for the Pages deployment and use GitHub's **Visit site** link. Test in a fresh browser profile before submitting. The hosted browser starts with its own fictional demo registry and history.

GitHub Pages publication normally exposes the site publicly; review the source and use fictional data only. If you change the editable files under `dist/`, run `npm run build` to regenerate the root `index.html`, then commit both versions. Run `npm test` before publishing a revision.

## Workflow

1. **Intake:** accept six vendor claims. Missing values become explicit findings.
2. **Evidence extraction:** recognize labeled key/value text or flat JSON across company registration, tax evidence and banking confirmation. Keep source lines/keys and flag ambiguity.
3. **Validation:** require the expected fields and evidence; apply demo tax identifier format rules for India, United States and United Kingdom; validate email and fictional account tokens.
4. **Reconciliation:** compare submission claims and evidence for legal name, country, registration ID, tax ID, beneficiary and account reference. Allow normalized suffix/punctuation equivalence; fuzzy similarity is informational, never identity proof.
5. **Registry screening:** reject a confirmed duplicate; hold conflicting tax identity, shared account reference or a highly similar entity for review.
6. **Decision and follow-up:** deterministic precedence `confirmed duplicate → Rejected; otherwise any flag → Pending; no flags → Approved`. Provide evidence, severity, next actions, editable vendor follow-up draft, and audit output.

Company and beneficiary comparisons are case-insensitive. The decision report displays both sides of any registry match (including recorded beneficiary names, masked account references and field-by-field match results) and a complete audit checklist with red-cross flagged checks above green-tick passed checks. Matching an account is computed from full fictional tokens before masking; a matching beneficiary name alone is not treated as proof of the same legal entity.

All stages perform actual computations. The optional walkthrough pacing briefly pauses between stage events so the audience can observe them; it does not change the decision or fabricate checks. The wall clock duration includes those pauses.

## Scenario coverage

| Sample | Expected outcome on fresh workspace | Rationale |
|---|---|---|
| Complete submission | Approved | All six fields and three evidence documents agree; no existing identity. |
| Missing bank evidence | Pending | Required evidence absent; request bank confirmation. |
| Beneficiary mismatch | Pending | The account beneficiary differs from the vendor legal entity. |
| Duplicate registration | Rejected | Exact tax identity and normalized name exist in the registry. |
| Subtle tax ID conflict | Pending | Both IDs have valid-looking formats but disagree by one digit. |

Five editable fixture submissions are provided in `samples/`. Open the app and use **Import JSON**, or select the matching built-in example. Edit a claim or evidence field and rerun to demonstrate that the outcome is computed, not fixed. The expected outcome assumes a fresh registry: running the approved fixture twice creates an actual duplicate on the second run. Reset the demo workspace in Policy & controls before recording if needed.

## Input schema

```json
{
  "legalName": "Fictional Company Pvt Ltd",
  "country": "IN",
  "registrationId": "DEMO-REG-1234",
  "taxId": "27ASTFC6204K1Z7",
  "bankRef": "DEMO-ACCT-1234",
  "email": "accounts@vendor.example",
  "docs": {
    "registration": "Document type: Company registration\nLegal name: Fictional Company Pvt Ltd\nCountry: IN\nRegistration number: DEMO-REG-1234",
    "tax": "Document type: Tax registration\nLegal name: Fictional Company Pvt Ltd\nCountry: IN\nTax ID: 27ASTFC6204K1Z7",
    "bank": "Document type: Bank confirmation\nAccount holder: Fictional Company Pvt Ltd\nAccount reference: DEMO-ACCT-1234"
  }
}
```

Documents may also be flat JSON maps (e.g. `{"beneficiary":"Fictional Company Pvt Ltd","bankRef":"DEMO-ACCT-1234"}`). Do not use real personal, tax or bank identifiers. The country patterns are illustrative format checks, not current regulatory advice, validation of checksums, or registry confirmation.

## Architecture and design choices

- `dist/engine.mjs`: pure review engine and scenario fixtures; takes arbitrary structured inputs and the current registry, emits actual stage events, findings, evidence and final decision. No mutation of inputs.
- `dist/app.mjs`: UI state, uploads, results, audit export, local persistence, registry additions, filtered run history and draft communication.
- `dist/styles.css`, `dist/index.html`: responsive, independent static interface.
- `tests/engine.test.mjs`: repeatable unit/integration logic tests using Node's native runner.
- `samples/`: fixture submissions for independent replay.
- `index.html`: ready-to-deploy standalone release generated by `npm run build` using `build-offline.mjs`.
- `DEMO.md`: short presentation sequence and design questions; `Solution guide` is the in-app full explanation.

The system deliberately uses auditable extraction, entity normalization and similarity scoring rather than an LLM for structured, high-consequence decisions. AI-assisted development helps accelerate the build; the live system does **not** claim to call an AI model. Predictable policy gates are more appropriate than a generative approval recommendation for these inputs. For real-world unstructured scans, use an OCR/extraction service with confidence and provenance, then route only validated fields through the existing policy engine.

## Data and safety limitations

- This is a demo, not verified KYB, tax compliance or bank verification. No external document authenticity, sanctions, beneficial ownership or registry checks.
- Fictional text/JSON document evidence only. No binary PDFs or image OCR.
- Browser-local persistence is isolated to each origin/browser profile; there is no shared server-side database or authentication/role control in the workflow itself. The hosting audience is managed separately. A production deployment would use server-side records, access control, encrypted evidence storage, retention, immutable audit logging, authenticated review and authentic external verification.
- Follow-up messages are draft text only. They can be edited, copied or downloaded; the app does not send email.
- Approved means the configured demo rules passed, not independent identity authentication.

## Demo and testing

See `DEMO.md` for a suggested short demo and design questions. `npm test` runs all engine tests. The dashboard starts at zero completed runs; all metrics update from actual completed workflows.
