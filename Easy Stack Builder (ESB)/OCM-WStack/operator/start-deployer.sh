#!/usr/bin/env bash
# SPDX-License-Identifier: Apache-2.0
set -Eeuo pipefail
# Run inside the pinned ORCE image with a NEW dedicated /data volume.
archive=${1:-/handover/installable/orce-esb-ocmwstack-12.6.4.tgz}
test -f "$archive"
test -f /opt/maestro/MBE/packages/node_modules/node-red/red.js
mkdir -p /data
cd /data
npm install --omit=dev --ignore-scripts --no-audit --no-fund "$archive"
bash /data/node_modules/orce-esb-ocmwstack/deploy.sh check
exec node /opt/maestro/MBE/packages/node_modules/node-red/red.js \
  --userDir /data --settings /handover/operator/deployer-settings.js
