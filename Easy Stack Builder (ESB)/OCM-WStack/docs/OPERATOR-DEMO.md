<!-- SPDX-License-Identifier: Apache-2.0 -->
# Full ESB installation on a fresh cluster

Start with a new dedicated cluster, present the ESB node in ORCE, deploy the whole
stack, then present the new OCM application. Rehearse this complete path before
the meeting. Use a second fresh cluster for a live fresh-install demonstration;
do not describe the rehearsed cluster as empty. Record actual durations: cloud
provisioning, image transfer and DNS do not have a guaranteed fixed completion time.

## 1. Prepare the inputs

The handover contains `installable/`, `source/`, `operator/`, `images/`, `docs/`,
the matrix and SHA-256 manifest. It is an online installer: platform images,
Helm charts and npm dependencies still require internet. It is not air-gapped.

| Input | Owner and check |
| --- | --- |
| New IONOS managed cluster | Platform operator/Mani: authorized project, dedicated target, Ready Linux amd64 nodes, LoadBalancer support and dynamic RWO storage. Allocate capacity for all platform/native charts; no universal tested minimum is claimed. |
| Self-contained cluster-admin kubeconfig | Platform operator: embedded credentials, no workstation-only file references; check Kubernetes/kubectl compatibility. |
| New hostname and TLS full chain/private key | DNS operator: e.g. `mani-demo.example.org`; exact certificate coverage. Do not repoint existing IONOS/OSC hosts. |
| Destination registry | Registry owner: push and cluster pull access for seven included native images. |
| Linux workstation/VM or Linux Docker engine | Mani: Docker, Python 3, kubectl and Skopeo. Windows can use WSL with Docker integration. |
| New initial UI and application editor passwords | Mani: separate test credentials, at least 12 characters. Not supplied in this package. |

In IONOS, create the managed cluster/node pool, wait for Ready, download kubeconfig
and identify its storage class. Record cluster ID, region, version, node count/size
and time. ESB owns `observability`, `security`, `argocd`, `infrastructure`,
`ocm-wstack` and cluster-scoped resources. **Do not pre-create these namespaces.**
Tenant teardown does not reset a full cluster. From the extracted handover root:

```sh
python3 operator/verify-package.py
mkdir -p ../esb-private ../esb-results
chmod 700 ../esb-private ../esb-results
export KUBECONFIG=/absolute/private/new-cluster.yaml
python3 operator/fresh-cluster.py --kubeconfig "$KUBECONFIG" \
  --mode before --output ../esb-results/before.json
```

For a selected non-default storage class add `--storage-class <actual-name>` and
set the same value in ESB. This read-only check covers freshness/nodes/storage;
ESB preflight and live validation are still required.

## 2. Import the native image baseline

`images/images-lock.json` records seven source commits/digests; images are Linux
amd64. Mirror them to your registry without rebuilding. Placeholders must be
replaced with the operator's real values. Credentials stay in private files.

```sh
export REGISTRY_AUTH_FILE=/absolute/private/registry-auth.json
skopeo login --authfile "$REGISTRY_AUTH_FILE" registry.example.org
python3 operator/import-images.py --images images \
  --registry registry.example.org --prefix esb-cr01 \
  --pull-secret esb-native-pull --output ../esb-private/image-overrides.json
```

The helper preserves and verifies destination digests. `--plan` performs no upload.
For anonymously readable repositories omit `--pull-secret` and the next step.
For a private registry, start the watcher in a second terminal **before deploy**:

```sh
python3 operator/seed-pull-secret.py --kubeconfig "$KUBECONFIG" \
  --cluster-uid ACTUAL_UID_FROM_BEFORE_JSON --tenant-host mani-demo.example.org \
  --dockerconfig "$REGISTRY_AUTH_FILE" --name esb-native-pull
```

Replace the UID and host. It checks cluster identity, waits for the matching ESB
ownership marker and ESB-created namespace, then creates the Secret. It never
creates namespaces or overwrites an existing Secret. This preserves freshness.
Use embedded `auths`, not a workstation credential-helper-only config. Confirm
watcher success; on retry inspect the existing Secret rather than overwriting it.

## 3. Start the ORCE deployer outside the target cluster

Use a new volume/container for rehearsal. The pinned ORCE image contains the tools;
the start script installs this ESB archive, checks tools and starts ORCE. Resolve
tool/version failures before continuing. No privileged mode or Docker socket is
needed: ESB invokes kubectl/Helm against the uploaded kubeconfig.

```sh
docker run --name esb-mani-deployer \
  -p 127.0.0.1:1880:1880 -v esb-mani-deployer-data:/data \
  -v "$PWD:/handover:ro" --entrypoint bash \
  ecofacis/xfsc-orce:2.0.15@sha256:cd1ca5f52fb3f907daebc5e1de0dc2032b14d1541b246cedde79b03a47a30973 \
  /handover/operator/start-deployer.sh
```

Open `http://127.0.0.1:1880/ocm-deployer/`. On a remote VM keep that binding and
use `ssh -L 1880:127.0.0.1:1880 <user>@<vm>`. Do not replace a shared deployer.
The local rehearsal settings are not a public-facing server configuration.

## 4. Import/configure the ESB node

Copy `operator/deployment.example.json` to `../esb-private/deployment.json`.
Replace `REPLACE_BASE_DOMAIN`; set tenant/subdomain/storage class. Copy the
**nativeImageOverrides object** from the import receipt into that configuration.
Keep manual DNS, dashboards off and IONOS traffic policy `Cluster`. The runtime
uses the pinned public ORCE base; application files come from this exact package.

```sh
python3 operator/make-flow.py --config ../esb-private/deployment.json \
  --output ../esb-results/esb-flow.json
```

Import the flow in ORCE. Open **OCM W-Stack**, category **Easy Stack Builder**.
Check **Access → Native image baseline**. Upload kubeconfig, TLS full chain/key
and enter the two new passwords in credential fields. Press the editor's Deploy
button to save the flow; this does not run cluster deployment. The **deploy Inject
node** starts installation. No Inject is configured to run automatically.

## 5. Install the entire stack

1. Press **preflight**; require output 1 status `charts-validated`. Resolve any
   tool, certificate, registry, API or chart error first.
2. Ensure the private-registry watcher is running if needed. Press **deploy**.
   Outputs 1/2/3 are result/progress/log. Keep the deployer running.
3. When progress reports the Envoy LoadBalancer address and DNS records, create
   only the new host's A (IPv4), AAAA (IPv6) or CNAME (hostname) record. Confirm
   public resolution and TLS. Do not copy the existing application's address.
4. If `action-required` reports DNS pending, resolve it and run **deploy** again
   with the same configuration. Retain the initial result; this is a resumed
   first install, not a second clean cycle.
5. Press **validate**. Require `status: ready`, `clusterReady`, `certificateReady`,
   `gatewayConfigurationReady`, `internetVerified` and UI native readiness true.
   Investigate every non-Synced/non-Healthy Argo application and failed Pod.
6. Save receipts:

```sh
python3 operator/fresh-cluster.py --kubeconfig "$KUBECONFIG" \
  --mode after --output ../esb-results/after.json
docker logs esb-mani-deployer > ../esb-results/deployer-console.log 2>&1
```

Also retain ESB result/progress and `/data/ocm-deployer-logs`. Review before sharing.
Do not export all of `/data`; it includes stored node credentials.

## 6. Test the new OCM application

Open `https://<new-tenant-host>/orce/`, not the deployer editor. Login and complete
the required first password change for the new test account. Confirm logout/login,
reload, EN/DE/FR, credential list/detail, permissions, service health, provenance
and audit. Existing environment accounts remain untouched.

Press **test-credentials** only when ready to create disposable data. Its confirmation
is `CREATE TEST CREDENTIAL`; it issues, accepts and reads back an SD-JWT credential.
Data is retained: record created IDs. Check Verify against native status/audit.

Extract `source/ocm-wstack-source.tar.gz` into a separate work directory. From its
module directory create a Python venv and install `test/bdd/requirements.txt`.
Set `OCM_BASE_URL` to the new HTTPS origin without `/orce`, plus `OCM_USERNAME`
and `OCM_PASSWORD` for the new test account. Then run:

```sh
python test/bdd/run.py --suite core --output /absolute/esb-results/bdd-core-run1
```

For the 19 functional scenarios also set `OCM_CREDENTIAL_ID` and
`OCM_REFRESH_BODY_FILE` (JSON with `targetDid`, `validFrom`, `validUntil`), then
select `--suite functional`. [LIVE-BDD.md](LIVE-BDD.md) covers the nine cross-OCM
scenarios with a second OCM and one real Clearing scenario with signed inputs.
One fresh cluster supplies neither an independent peer nor Clearing credentials.
Core success alone does not establish all matrix rows. Record browser versions,
language/keyboard results, operation IDs, audit IDs and any unresolved dependency.

## 7. Meeting route and retries

Show the new cluster's before receipt and source/image manifest. Open the ESB node,
show configuration, run preflight/deploy, explain the reported phase, show the
new DNS target, validate, then open the new OCM UI and demonstrate credential
lifecycle/audit. End with the matrix and specific acceptance decisions.

For a live fresh demonstration reserve a second empty cluster, new hostname,
matching certificate and separate node configuration. Keep rehearsal evidence as
a fallback clearly labelled with its date/cluster UID. For a retry use the same
configuration and deploy; never delete ownership markers/PVCs to force freshness.
Cluster deletion after evidence retention is a separate operator action, not
automated by this guide.

## Building from source

```sh
git clone https://github.com/eclipse-xfsc/smartdeployment.git
cd smartdeployment
git fetch origin pull/10/head
git checkout --detach <agreed-full-commit>
cd 'Easy Stack Builder (ESB)/OCM-WStack'
npm pack --ignore-scripts
sha256sum orce-esb-ocmwstack-12.6.4.tgz
```

Use the full commit in the handover manifest and verify it after fetch. Version
12.6.4 alone does not identify this candidate. An open PR is not a merged release.
See [acceptance boundaries](ACCEPTANCE-BOUNDARIES.md) for retained decisions.
