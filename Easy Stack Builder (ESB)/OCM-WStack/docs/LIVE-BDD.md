<!-- SPDX-License-Identifier: Apache-2.0 -->

# Live BDD execution and release evidence

`esb-ocm-wstack-ci.yml` checks the source, deployment regressions and all BDD step bindings without a live environment. `esb-ocm-wstack-live.yml` additionally executes real requests after changes merge to `main`, or by manual workflow dispatch. It never uses a pull-request event with environment credentials. Its `cr01-acceptance` environment must point to a dedicated review system with authorized fixture creation/removal.

The repository maintainer configures these environment values:

| Kind | Names | Purpose |
| --- | --- | --- |
| Variables | `OCM_BASE_URL`, `OCM_CREDENTIAL_ID`, `OCM_ISSUER_DID`, `OCM_DEPLOYED_REVISION` | Origin without `/orce`, existing credential fixture, issuer DID and actual deployed Git revision |
| Secrets | `OCM_USERNAME`, `OCM_PASSWORD`, `OCM_REFRESH_BODY_JSON` | Existing test operator and renewal body `{targetDid,validFrom,validUntil}` |
| Variables | `OCM_PEER_BASE_URL`, `OCM_PEER_ISSUER_DID` | Second OCM for four-type issuance and relationships |
| Secrets | `OCM_PEER_USERNAME`, `OCM_PEER_PASSWORD` | Existing test operator on the peer |
| Secret | `OCM_CLEARING_INPUTS_JSON` | `{"provider":"gaia-x","credentials":{"gaiax-legal-person":"<stored credential ID>","gaiax-vat-id":"<stored credential ID>","gaiax-terms-and-conditions":"<stored credential ID>"}}`; select actual signed, valid credentials already in the test wallet |

Deploy the accepted candidate before the run and record its image digests, Helm values hash and source revision. The test-source SHA and operator-declared deployed revision are separate evidence fields: a declared variable does not independently prove a running binary's identity. This workflow does not modify cluster configuration, DNS, existing passwords or the deployment itself. Release orchestration and approval remain with the operator/maintainer.

`all` runs functional (19 scenarios), cross-OCM (9) and real Clearing (1). Missing configuration fails explicitly. A failed suite is retained and stops the run; there are no automatic retries or skipped-success results. JSON summaries, Behave/JUnit evidence and logs are uploaded even on failure. Signed Clearing inputs and test credentials stay in environment secrets and temporary input files, not artifacts. Each suite remains bounded API evidence; it does not establish every browser/role combination in F-01 or all F-01–F-08 subcases by itself.

To run the same entry point locally, set the environment values above plus `SELECTED_SUITE` (`functional`, `cross-ocm`, `clearing` or `all`), then run:

```sh
python test/bdd/ci.py --output /absolute/path/outside-repository/new-evidence-directory
```

For three clean runs under F-09, install the UI bundle into a new empty namespace for each cycle, capture its unique Pod/PVC identities and native-image baseline, run the required suites once, and verify owned fixture and namespace cleanup. Three repeated executions against one installation are not three clean installs. Independent FACIS/IONOS installation under N-01 remains a separate operator test.

N-03 and N-04 are **Partial**, with implemented controls and missing acceptance evidence described in [security controls and ownership](SECURITY-CONTROLS-AND-OWNERSHIP.md). This documentation revision performs no additional security assessment or remediation. Existing scan jobs have not been disabled or converted to successes. The Eclipse dependency/IP gate and approval of the modified native image baseline remain separate acceptance decisions.
