# Security controls and ownership — N-03 / N-04

Both rows are **Partial**: existing controls are implemented and credited, while
the complete original acceptance criteria have not been demonstrated. This is a
supplier evidence status, not a Pass, risk acceptance or a new security assessment.
The original Must priorities and thresholds remain unchanged.

## Architecture and responsibility

ESB is a Node-RED module installed inside an ORCE runtime, rather than a separately
maintained ESB container image. This determines where controls and image scans are
applied; it does not make hardening inapplicable to the module or its UI.

| Layer | Contribution and accountable owner |
| --- | --- |
| ESB module, application UI and deployment charts | Supplier maintains application controls, credential handling, chart defaults and their tests. |
| ORCE base image and Node-RED runtime | ORCE image maintainer provides patched images; operator secures editor/runtime configuration and deployer credential storage. |
| Native service images and behavior | Each native maintainer provides fixes, tested digests and release evidence. Supplier verifies its integration. |
| Host OS, Kubernetes and ingress | IONOS/OSC operator maintains host/cluster policy, CNI enforcement, ingress/TLS, actual privileges and operational evidence. |
| Acceptance | FACIS/eco agrees mappings/deviations and records acceptance or signed risk decisions. No such decision is invented here. |

Node-RED documents security for the runtime, editor/admin API and application HTTP
nodes in its [securing guide](https://nodered.org/docs/user-guide/runtime/securing-node-red).
[NIST SP 800-190](https://csrc.nist.gov/pubs/sp/800/190/final) likewise treats image,
runtime, orchestrator and host controls as distinct layers. Hardening is therefore
not limited to software that ships its own Docker image.

## N-03 — Transport security and secrets: Partial

| Existing control / evidence | Exact limit |
| --- | --- |
| [Gateway TLS policy](../charts-gateway/templates/tls-policy.yaml) sets minimum and maximum TLS 1.3. | Source configuration is not an all-endpoint live TLS report. |
| [Credential storage](../README.md#secrets-and-credentials) separates encrypted Node-RED deployer credentials from Kubernetes runtime Secrets; temporary credential files use mode 0600 and are removed after the run. | The deployer credential store is outside Kubernetes. Agree its mapping to the literal all-secrets-in-Kubernetes criterion; do not claim that criterion already passes. Kubernetes Secrets alone do not prove encrypted etcd storage. |
| [Runtime flows](../charts-runtime/files/flows.json) encrypt pending Clearing recovery material with AES-256-GCM and delete it after confirmed native storage readback. | This is bounded recovery-data protection, not proof that all Mongo values are encrypted or all full-run storage cases pass. |
| [Metadata-only log implementation](../lib/deployment-log.js) and [regressions](../test/deployment-log.test.js) omit raw command output, arguments and free-form errors from exported deployment logs. | Historical raw logs and sensitive Helm backups still need the operator's retention/review procedure. This does not certify every application/native log. |
| Recorded [CI run 47692672822](https://github.com/eclipse-xfsc/smartdeployment/actions/runs/47692672822): module secret-scan job succeeded. | It uses gitleaks `detect --no-git` on the module. It is not a complete Git-history or image secret scan. The overall run failed its separate Eclipse Dash licence gate. |

To complete acceptance, supplier QA and the platform operator must retain the
agreed all-ingress TLS results, full-history and image secret-scan/triage receipts,
and Kubernetes/Mongo/log inspection from the full test run. The acceptance owner
must resolve the deployer-store mapping. No fresh scan or remediation is claimed
by this documentation revision.

## N-04 — Hardening: Partial

| Existing control / evidence | Exact limit |
| --- | --- |
| [Application ORCE chart](../charts-runtime/templates/runtime.yaml): UID/GID 1000, `runAsNonRoot`, `allowPrivilegeEscalation: false`, dropped `ALL` capabilities, `RuntimeDefault` seccomp; runtime ServiceAccount token automount disabled. | These are controls for the application ORCE workload, not proof that all platform/native/deployer containers are non-root or all effective RBAC is least-privilege. |
| [Embedded Mongo chart](../charts-runtime/templates/mongo.yaml): non-root UID/GID 999, no privilege escalation, dropped capabilities, token automount disabled. | Does not establish compliance of an external Mongo installation. |
| [Reconciler template](../deployment/templates/reconciler.json): non-root, RuntimeDefault seccomp, no privilege escalation, dropped capabilities and read-only root filesystem. | Applies to this workload; do not generalize its read-only filesystem to every container. |
| [NetworkPolicy templates](../charts-runtime/templates/networkpolicy.yaml) constrain application and database traffic. | Effective enforcement depends on the deployed CNI and actual values; no new live policy test is claimed. |
| [Installer prerequisites](../README.md#prerequisites) and [operator runbook](OPERATOR-DEMO.md) document a dedicated target cluster and a bootstrap cluster-admin kubeconfig. | Bootstrap administration is distinct from runtime workload identity and needs explicit criterion mapping. The rehearsal deployer uses its base image's default root user; the application chart's non-root setting is not a deployer-wide guarantee. |

The original criterion still requires exact-image vulnerability evidence, SPA and
WebSocket DAST, and effective pod/security-context/RBAC review. Image maintainers,
platform operator and supplier QA must provide their respective receipts; the
acceptance owner must agree any bootstrap exception. The original zero Critical /
zero High rule requires results or signed risk acceptance, neither inferred here.

The recorded native Retrieval failure
`TestValidateCredentialResponseRejectsSDJWTIssuerMismatchBeforeSigner` remains
unresolved in the available evidence. The separate prior module suite (113 passing
tests) does not override that native result. [Existing security notes](../README.md#security-notes)
also remain visible; this status change does not declare existing findings fixed.

## Recording the result

For each remaining check, record tested commit/image digest, environment, tool and
version, date, exact scope, result, evidence path, responsible owner and reviewer
decision. The matrix records **Partial** for N-03/N-04 and keeps formal acceptance
pending. No domains, passwords, running workloads or scan jobs are changed by
this documentation update.
