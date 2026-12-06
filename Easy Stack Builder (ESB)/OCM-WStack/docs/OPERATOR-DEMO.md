<!-- SPDX-License-Identifier: Apache-2.0 -->
# Independent operator installation and demo

Use a prepared existing application for the meeting. Run the independent install
beforehand, on a dedicated test cluster, and retain its logs. Do not make a live
meeting depend on cloud provisioning, certificate issuance or image downloads.
This guide is executable guidance, not a receipt that an independent operator
has already completed it.

## 1. Identify the exact source

Agree the source commit with the reviewer. A merged commit or explicitly accepted
candidate is required; do not assume an open PR is already in `main`.

```sh
git clone https://github.com/eclipse-xfsc/smartdeployment.git
cd smartdeployment
git checkout --detach <agreed-commit>
git rev-parse HEAD
git status --porcelain
cd 'Easy Stack Builder (ESB)/OCM-WStack'
npm pack --ignore-scripts
sha256sum orce-esb-ocmwstack-12.6.4.tgz
```

Replace the placeholder before running. Record commit, clean/dirty state,
archive hash, `upstream-lock.json`, every native image reference/digest and
the optional prebuilt runtime image digest. Package version `12.6.4` alone does
not identify the release. [UI-BUNDLE.md](UI-BUNDLE.md) explains building the
optional image from `image/Dockerfile` with its dependency lockfile.

## 2. Choose the installation being demonstrated

**Full ESB stack:** provision a new dedicated IONOS Managed Kubernetes cluster
in the authorized project; OSC is another supported deployment context described
in the README. Give the deployer a self-contained cluster-admin kubeconfig with
embedded credentials. Confirm persistent storage, public LoadBalancer support,
and the [tool and egress prerequisites](../README.md#tools-and-versions).
Size the node pools for all pinned native and platform charts; the repository
does not define a universal minimum node size. Reserve a separate test hostname
and valid certificate. Keep existing application domains and accounts intact.

The full bootstrap owns `observability`, `security`, `argocd`, `infrastructure`
and `ocm-wstack` plus cluster-scoped resources. An empty namespace alone is not
an empty full-stack target. An existing ownership marker means resume/update,
not a fresh installation. Tenant teardown leaves platform resources behind.

**UI-only acceptance:** use a new empty namespace and independently generated UI
state, reusing the explicitly identified native OCM infrastructure. Follow
[UI-BUNDLE.md](UI-BUNDLE.md), including native endpoints, routing and secret
preparation. Record unique namespace, Pod and PVC identities for each cycle.
This is the appropriate way to demonstrate a clean UI installation; label it
as UI-only and do not claim a fresh native cluster.

## 3. Install and present the ESB node

Use an existing Linux ORCE/Node-RED deployer whose container has the tools listed
in the README. Application ORCE and deployer ORCE are separate processes. Install
the archive in the deployer's actual user directory, then restart that deployer:

```sh
cd /data  # substitute the deployer user directory if different
npm install --omit=dev --ignore-scripts --no-audit --no-fund /private/orce-esb-ocmwstack-12.6.4.tgz
```

Open the deployer editor. Add **OCM W-Stack** from **Easy Stack Builder**.
Upload the new test cluster kubeconfig and certificate/key; configure provider,
base domain, tenant, storage class and separate initial UI/editor credentials.
For IONOS use `externalTrafficPolicy: Cluster`. Use manual DNS unless the
operator explicitly intends the configured provider to manage the new zone.
See the exact fields in [Install on IONOS](../README.md#install-on-ionos).

Wire `Inject -> OCM W-Stack`. Set the Inject property **msg.action** (not only
payload) to `preflight`; expect `charts-validated`. Then inject `deploy`.
Wire output 1 to results and output 2 to progress. Save output 3 to a private
file because full deployment logs can contain sensitive operational details.
When `public-access` reports the gateway address, configure the new test host's
DNS and let it propagate. Run `validate`: require `status: ready` and all
reported readiness checks. `action-required` is not a passing install.

Do not install/update the deployer module on the meeting environment without
recording its existing version and restart impact. A node palette version is
not proof that the application assets or native images were upgraded.

## 4. Show the actual OCM application

Open `https://<tenant-host>/orce/`. The deployment editor is not the application
UI. The application flow editor, when enabled, is `/orce/editor/`; do not edit
flows there during the demo, because packaged flows replace them on restart.

Use a disposable test operator with documented permissions and prepared test
credentials. Keep existing account passwords unchanged. In a new installation,
complete the initial password-change flow before automated tests.

Suggested 20-minute sequence:

1. **2 min:** show commit/digests, deployer outputs, healthy native services and
   the distinction between deployer, application and native services.
2. **5 min:** login, EN/DE/FR selector, keyboard skip navigation, credential
   search/filter/detail/raw view and issuer/holder/provenance.
3. **4 min:** verify an approved fixture; show the native Signer/Status mapping.
   Revoke only a disposable owned credential; compare native readback and audit.
4. **4 min:** issue/accept a disposable credential and show the actual receiver.
   If demonstrating a peer, identify it explicitly; same-tenant loopback is not
   independent cross-OCM interoperability. Show relationship update/audit.
5. **2 min:** show Clearing readiness and input selection. Run a real request
   only with the agreed working provider and valid signed inputs. If blocked,
   display the precise error and dependency instead of simulating success.
6. **3 min:** show BDD receipts, installation evidence, docs and the matrix's
   supplier-delivery/acceptance distinction. Record decisions and owners.

## 5. Retain independent evidence

Follow [LIVE-BDD.md](LIVE-BDD.md) for functional, cross-OCM and real Clearing
suites, environment inputs and receipts. Functional-only results do not prove
all matrix rows. Retain source/deployed revisions, image digests, Kubernetes and
tool versions, timestamps, readiness JSON, sanitized logs, browser versions,
screenshots and operation/audit IDs. Do not put credentials, kubeconfig or raw
tokens in evidence archives. Clean up only the test records created by the run.

For three clean UI cycles, use three new namespaces with new UI/Mongo PVCs and
record native infrastructure reuse. For independent N-01 acceptance, the FACIS
operator executes the documented install unaided and records identity, date,
environment and deviations. For complete fresh-stack cycles use new dedicated
clusters; do not present `install-ui` or tenant teardown as a cluster reset.

If a demo step fails, retain the failure, identify its row and owner, and use
previous evidence only with its original timestamp and test scope. Do not
alter acceptance thresholds, existing domains or passwords to manufacture a pass.
