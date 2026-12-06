// SPDX-License-Identifier: Apache-2.0
// Dedicated LOCAL rehearsal container. Bind Docker to 127.0.0.1 only.
module.exports = {
  uiPort: 1880,
  flowFile: 'flows.json',
  httpAdminRoot: '/ocm-deployer',
  httpNodeRoot: '/api',
  functionGlobalContext: {},
  editorTheme: { projects: { enabled: false } }
};
