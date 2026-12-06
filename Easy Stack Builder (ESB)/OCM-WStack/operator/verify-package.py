#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Verify the handover manifest before using its sources and images."""
import hashlib,json,pathlib
root=pathlib.Path(__file__).resolve().parents[1]
manifest=json.loads((root/'MANIFEST.json').read_text())
for entry in manifest['files']:
    target=(root/entry['path']).resolve()
    if not target.is_relative_to(root): raise ValueError('Unsafe manifest path')
    if not target.is_file() or target.stat().st_size!=entry['bytes']: raise ValueError('Missing/size mismatch: '+entry['path'])
    with target.open('rb') as f:actual=hashlib.file_digest(f,'sha256').hexdigest()
    if actual!=entry['sha256']:raise ValueError('Hash mismatch: '+entry['path'])
print('Verified '+str(len(manifest['files']))+' files. Source: '+manifest['sourceCommit'])
