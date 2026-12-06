#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Read-only precheck and post-install receipt. Never emits Secret data."""
import argparse, datetime, json, pathlib, subprocess

def query(kubeconfig, *args):
    p = subprocess.run(['kubectl', '--kubeconfig', kubeconfig, '--request-timeout=30s', *args, '-o', 'json'], capture_output=True, text=True)
    if p.returncode:
        raise RuntimeError('Kubernetes read failed: ' + ' '.join(args))
    return json.loads(p.stdout)

def assess(namespaces, nodes, storageclasses):
    reserved = {'observability', 'security', 'argocd', 'infrastructure', 'ocm-wstack'}
    present = sorted(reserved.intersection(x['metadata']['name'] for x in namespaces['items']))
    ready = [n for n in nodes['items'] if not n['spec'].get('unschedulable') and any(c['type'] == 'Ready' and c['status'] == 'True' for c in n['status'].get('conditions', []))]
    defaults = [s['metadata']['name'] for s in storageclasses['items'] if s['metadata'].get('annotations', {}).get('storageclass.kubernetes.io/is-default-class') == 'true' or s['metadata'].get('annotations', {}).get('storageclass.beta.kubernetes.io/is-default-class') == 'true']
    return {'reservedNamespacesPresent': present, 'readySchedulableNodes': len(ready), 'defaultStorageClasses': defaults,
            'storageClasses': [s['metadata']['name'] for s in storageclasses['items']],
            'nodeAllocatable': [{'name': n['metadata']['name'], 'allocatable': n['status'].get('allocatable', {}), 'architecture': n['status'].get('nodeInfo', {}).get('architecture')} for n in ready]}

def main():
    p = argparse.ArgumentParser(); p.add_argument('--kubeconfig', required=True); p.add_argument('--output', required=True)
    p.add_argument('--mode', choices=['before', 'after'], default='before'); p.add_argument('--storage-class', default=''); a = p.parse_args()
    q = lambda *args: query(a.kubeconfig, *args)
    namespaces, nodes, sc = q('get', 'namespaces'), q('get', 'nodes'), q('get', 'storageclasses')
    result = assess(namespaces, nodes, sc)
    result.update({'at': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'mode': a.mode,
                   'clusterUid': q('get', 'namespace', 'kube-system')['metadata']['uid'], 'checksAreReadOnly': True})
    if a.mode == 'before':
        markers = q('-n', 'kube-system', 'get', 'configmaps')
        result['existingMarker'] = any(x['metadata']['name'] == 'esb-ocmwstack-v12' for x in markers['items'])
        result['storageSelectionValid'] = a.storage_class in result['storageClasses'] if a.storage_class else len(result['defaultStorageClasses']) == 1
        result['passed'] = not result['reservedNamespacesPresent'] and not result['existingMarker'] and result['readySchedulableNodes'] > 0 and result['storageSelectionValid']
        result['scope'] = 'Freshness, schedulable nodes and storage only; ESB preflight and live validation remain required.'
    else:
        pods = q('get', 'pods', '-A'); apps = q('-n', 'argocd', 'get', 'applications')
        result['pods'] = [{'namespace': x['metadata']['namespace'], 'name': x['metadata']['name'], 'uid': x['metadata']['uid'],
                           'phase': x['status'].get('phase'), 'ready': any(c['type'] == 'Ready' and c['status'] == 'True' for c in x['status'].get('conditions', [])),
                           'images': [{'name': c['name'], 'image': c['image'], 'imageID': c.get('imageID', '')} for c in x['status'].get('containerStatuses', [])]} for x in pods['items']]
        result['applications'] = [{'name': x['metadata']['name'], 'sync': x.get('status', {}).get('sync', {}).get('status'), 'health': x.get('status', {}).get('health', {}).get('status')} for x in apps['items']]
        result['scope'] = 'Observed state only; inspect every non-ready Pod and non-Synced/Healthy application. Not a functional acceptance verdict.'
    target = pathlib.Path(a.output); target.parent.mkdir(parents=True, exist_ok=True); target.write_text(json.dumps(result, indent=2)+'\n')
    print(json.dumps({k: result[k] for k in ['mode', 'clusterUid', 'scope']} | {'output': str(target)}))
    return 2 if a.mode == 'before' and not result['passed'] else 0

if __name__ == '__main__':
    raise SystemExit(main())
