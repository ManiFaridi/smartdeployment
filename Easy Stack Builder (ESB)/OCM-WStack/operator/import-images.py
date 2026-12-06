#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Mirror the supplied OCI images without rebuilding. Uses skopeo login auth."""
import argparse, json, pathlib, re, subprocess

COMPONENTS = {'signer', 'storage', 'status', 'contentsigner', 'retrieval', 'didcomm', 'sdjwt'}

def make_overrides(lock, registry, prefix, pull_secret):
    if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9.:-]*', registry):
        raise ValueError('Use a registry hostname, optionally with port; no scheme/path.')
    if not re.fullmatch(r'[a-z0-9][a-z0-9/_-]*', prefix):
        raise ValueError('Invalid registry repository prefix.')
    if pull_secret and not re.fullmatch(r'[a-z0-9]([a-z0-9.-]*[a-z0-9])?', pull_secret):
        raise ValueError('Invalid pull Secret name.')
    if {r['component'] for r in lock['images']} != COMPONENTS or len(lock['images']) != 7:
        raise ValueError('Expected exactly seven native components.')
    result = {}
    for r in lock['images']:
        if not re.fullmatch(r'sha256:[a-f0-9]{64}', r['manifestDigest']):
            raise ValueError('Invalid image digest.')
        value = {'repository': registry, 'name': prefix+'/'+r['component'], 'tag': 'cr01-candidate@'+r['manifestDigest']}
        if pull_secret: value['pullSecrets'] = pull_secret
        result[r['component']] = value
    return {'nativeImageOverrides': result}

def main():
    p = argparse.ArgumentParser(); p.add_argument('--images', required=True); p.add_argument('--registry', required=True)
    p.add_argument('--prefix', default='esb-cr01'); p.add_argument('--pull-secret', default=''); p.add_argument('--output', required=True)
    p.add_argument('--plan', action='store_true'); a = p.parse_args()
    root = pathlib.Path(a.images); lock = json.loads((root/'images-lock.json').read_text()); result = make_overrides(lock, a.registry, a.prefix, a.pull_secret)
    for r in lock['images']:
        dest = a.registry+'/'+a.prefix+'/'+r['component']+':cr01-candidate'
        if a.plan:
            print(r['component']+' -> '+dest+'@'+r['manifestDigest']); continue
        subprocess.run(['skopeo','copy','--preserve-digests', 'oci:'+str((root/'oci').resolve())+':'+r['ociRef'], 'docker://'+dest], check=True)
        actual = subprocess.check_output(['skopeo','inspect','--format','{{.Digest}}','docker://'+dest], text=True).strip()
        if actual != r['manifestDigest']: raise RuntimeError('Registry changed digest for '+r['component'])
    target = pathlib.Path(a.output); target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(result, indent=2)+'\n')
    print('Plan only; no upload performed.' if a.plan else 'Seven registry digests verified; generated '+str(target))

if __name__ == '__main__': main()
