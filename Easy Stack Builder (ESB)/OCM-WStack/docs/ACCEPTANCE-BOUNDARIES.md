<!-- SPDX-License-Identifier: Apache-2.0 -->
# CR01 implementation and acceptance boundaries

This is a technical review guide for the code delivered by this repository. It
does not amend the contract, approve a deviation, or record the principal's
acceptance. The original matrix's criteria and priorities remain authoritative.

## Record delivery and acceptance separately

Use **Supplier implementation delivered — acceptance pending** only for an
identified implementation with scoped evidence. Record the test outcome, missing
input, decision owner and remaining action separately. Use **Verification
incomplete** where supplier QA is still missing. These are project-defined review
labels, not a standardized substitute for Pass, an agreed waiver, or an assertion
that every exit criterion is met. A failing check retains its failure result.

The June 2026 activity breakdown includes the OCM application UI, EN/DE/FR,
accessibility for major user agents, BDD, packaging and documentation. The ESB
deployer is only one part of that delivery. Repairing native OCM business services
is a different responsibility from implementing and testing their UI integration.
If native fixes are proposed, the changed image baseline needs explicit review;
calling the whole application UI out of scope would not describe this delivery.

## Code and remaining acceptance decisions

Paths below are relative to the module. Named functions refer to
[`charts-runtime/files/flows.json`](../charts-runtime/files/flows.json).

| Row | Implemented surface and source | What this does not establish |
| --- | --- | --- |
| F-01 | Application login, logout, session hydration and password change: `local-auth`, `modules/Auth`, `permissions`, `runtime`; browser form and `auth.changePassword` in [UI source](../charts-runtime/files/ui/index.js). HTTP commands and authenticated Socket refresh/action handling are documented in [API inventory](API-INVENTORY.md). | A human walkthrough needs attribution; route authorization tests are not every successful role/action workflow. Record the principal's protocol mapping and agreed coverage. |
| F-03 | `adapters.verify` calls native Signer `/v1/credential/verify`; validity and fresh native status participate in the verdict. Credential Verification Service is separately deployed and configured. | A reachable Verifier presentation-list route does not prove a successful OID4VP verification transaction. The principal and OCM owner must accept Signer/Status mapping or specify the required presentation contract. |
| F-05 | `clearing`, `clearing-transport`, `clearing-jwt`, `modules/ClearingCenter` and UI `ClearingCenterView` implement discovery, input selection, exchange, progress, failure/recovery and native storage. | No real success without the agreed working provider contract and three valid signed inputs: LegalPerson, VatID, TermsAndConditions. A mock or an HTTP error is not successful receipt. |
| F-08 | `provenance`, `modules/Provenance` and UI `ProvenanceGraph` show declared issuer/holder data, verification history, explicit parent lineage and permission-aware relationship navigation. | Native records do not always contain a Verifier DID. Do not invent that identity. The principal and native owner must accept a recorded verification actor/service plus explicit unavailable identity, or supply the required native DID/contract; then verify the agreed single- and multi-hop cases. |
| F-09 | [BDD suites](../test/bdd), [live workflow guide](LIVE-BDD.md), [UI installation helper](../deployment/ui-bundle.py) and [repeat/rollback/cleanup instructions](UI-BUNDLE.md) exist. Native Storage remains the system of record; `clearing.persist` removes temporary encrypted recovery material after confirmed readback. | Repeating tests is not a clean installation. Fresh UI/PVC cycles reuse native infrastructure. Modified native images require a baseline decision; suites do not encode all matrix subcases. `clearing_jobs.encryptedCredential` means a blanket zero-credential-bytes-in-Mongo claim is false. Agree that bounded exception and test real exchange/recovery/cleanup. |
| N-01 | [Full-stack deployer](../deploy.sh) installs shared platform components across namespaces and needs a dedicated cluster. [Standalone UI bundle](UI-BUNDLE.md) installs into an empty namespace with native services already available. | The two installation scopes must not be conflated. The standalone namespace requirement is technically meaningful. Independent FACIS execution on IONOS requires an operator other than the implementer to retain their own receipts. |
| N-07 | UI contains EN/DE/FR dictionaries, locale selection, labelled fields, skip navigation and focus/error semantics. [Accessibility report](ACCESSIBILITY.md) records limits. | Dictionary key parity is not translation-quality or four-browser conformance. Chrome/Firefox/Safari/Edge and agreed accessibility checks still require recorded coverage; they cannot be excluded simply because ESB is a deployer. |
| N-08 | [ADR](ADR.md), [API inventory](API-INVENTORY.md), [operator guide](OPERATOR-DEMO.md), [UI guide](UI-BUNDLE.md), [helper service analysis](HELPER-SERVICES-ORCE-REPLACEMENT.md) and source are delivered. | Documentation presence does not record reviewer approval, accepted architectural deviations or a completed independent installation. |
| N-09 | PR checks run source syntax, chart rendering, local regression tests and BDD binding checks without a cluster. The separate live workflow uses an explicitly configured review environment. | ESB's node packaging does not make CI or Eclipse IP review meaningless. Maintainers must configure the live environment, resolve or formally handle the IP gate, merge approved changes and publish the accepted release. Existing failures are not waived by this document. |

## Acceptance record to complete together

For each pending row record: original criterion; tested source and image digests;
test scope and result; receipt path; supplier contribution; external input or
decision; named owner; next action; and principal acceptance/date. Proposed
parameters stay proposed until agreed. N-03 and N-04 are **Partial**: implemented
controls are credited, with original requirements and remaining evidence retained.
See [security controls and ownership](SECURITY-CONTROLS-AND-OWNERSHIP.md).

The practical decision set is: verification workflow, Clearing provider/inputs,
temporary encrypted recovery retention, native image baseline, full-stack versus
UI-only install scope, browser coverage, document approval and release/IP gates.
The supplier supplies implementation and evidence; the principal records accepted
deviations and final acceptance.
