# Vera — demo & interview guide

## Preparation

1. Open the hosted site and confirm the dashboard loads.
2. From **Policy & controls**, reset the demo workspace (only fictional data in your browser). The baseline has three fictional registered vendors; completed runs should be zero.
3. Enable walkthrough pacing (default) so each stage is visible. Use a fresh browser profile or reset again before a live interview.
4. Keep one separate browser tab with the URL and the candidate guide. Record yourself narrating, not an AI voice. Do not submit a private link until the hiring team has access; use the site's sharing controls or ask the coordinator how they'd like to access it.

## Suggested 4-minute 30-second sequence

| Time | Show | Explain in your own words |
|---|---|---|
| 0:00–0:25 | Overview | Procurement teams manually collect evidence, compare vendor claims and decide whether onboarding should proceed. Vera automates repeatable checks and surfaces exceptions. |
| 0:25–1:20 | Complete submission | Load the editable sample. Show company, tax and bank evidence. Click Run assessment; the live view records six actual processing stages. |
| 1:20–1:55 | Approved report | All checks pass, evidence is traceable to source labels, and a registry entry is added. Approval is limited to configured demo policy. |
| 1:55–2:45 | Beneficiary mismatch | Load the mismatched banking case. The vendor data looks complete, but the account holder is different. Run and show Pending, the observed discrepancy, review priority and actionable follow-up. |
| 2:45–3:15 | Duplicate registration | Run the known duplicate example, or reload the same approved sample to prove the registry changes. Show the Rejected outcome and existing registry record. |
| 3:15–3:45 | Subtle tax-ID conflict or missing evidence | Demonstrate why valid formatting is not enough; cross-document consistency matters. The other samples are available for the interview. |
| 3:45–4:10 | Run history | Show actual counts, filter by decisions and inspect one historical run. Export an audit JSON or history CSV if helpful. |
| 4:10–4:30 | Policy and limits | The engine is deterministic, explainable and self-contained; no external model or regulatory verification. Explain how an enterprise version would add authenticated backend storage and external document/registry verification. |

The **Solution guide** sidebar page contains the full recruiter-facing case study, including workflow, five scenarios, source structure, data persistence, decision gates, testing and limitations. Point the interviewer there if they want more detail; no separate report is necessary for understanding the process.

## Interview questions to understand

- **What problem did you solve?** Evidence collection and review bottlenecks; reduce manual repetitive checks and route exceptions to a human.
- **Why these three outcomes?** Clear separation: approved only when all configured rules pass; pending when correctable/uncertain; rejected when exact pre-existing identity makes a new record redundant.
- **Why not have an LLM decide approvals?** Deterministic checks are auditable and testable. For structured input, an LLM adds variability without improving the decision. OCR or model-assisted extraction could help an unstructured evidence capture layer later; approvals should remain explicit policy decisions.
- **Where does the intelligent logic operate?** Aliased field extraction, entity normalization, fuzzy near-match identification, cross-document reconciliation and registry matching. The actual rule engine executes on each input. It does not call a hosted AI service.
- **What happens if the bank account details are inconsistent?** Hold the vendor, record the observed discrepancy, generate the requested correction, and leave approval blocked.
- **What about near matches?** The similarity score is not identity proof. Non-equivalent names are held for human review, even if their score is high.
- **What makes a run reproducible?** The input can be exported, every finding includes a short rule code/source, and output has policy version and stage events. The current registry affects duplicate results, so rerun on a fresh registry for baseline comparison.
- **What would you change for production?** Server-side data, authenticated roles, verified source integrations, OCR for scans, protected document storage, review ownership, immutable audit and data retention. Never claim this prototype performs those checks now.

Practice in your own words. Avoid claiming the application performs KYC/KYB verification, uses GPT at runtime, tests real identities, or sends emails.
