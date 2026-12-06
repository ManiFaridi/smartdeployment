# SPDX-License-Identifier: Apache-2.0
import importlib.util,pathlib,unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
def load(name):
    s=importlib.util.spec_from_file_location(name,ROOT/'operator'/(name+'.py'));m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m

class OperatorTests(unittest.TestCase):
    def test_import_digest_and_secret(self):
        m=load('import-images');lock={'images':[{'component':n,'manifestDigest':'sha256:'+'a'*64} for n in m.COMPONENTS]}
        result=m.make_overrides(lock,'registry.example.org','esb-cr01','review-pull')['nativeImageOverrides']
        self.assertEqual(len(result),7);self.assertEqual(result['signer']['pullSecrets'],'review-pull');self.assertIn('@sha256:',result['signer']['tag'])
        lock['images'][0]['manifestDigest']='latest'
        with self.assertRaises(ValueError):m.make_overrides(lock,'registry.example.org','esb-cr01','')
    def test_existing_namespace_is_not_fresh(self):
        m=load('fresh-cluster');r=m.assess({'items':[{'metadata':{'name':'ocm-wstack'}}]},{'items':[]},{'items':[]})
        self.assertEqual(r['reservedNamespacesPresent'],['ocm-wstack']);self.assertEqual(r['readySchedulableNodes'],0)
    def test_config_preserved_no_automatic_deploy(self):
        m=load('make-flow');config={'procedureVersion':12,'domainAddress':'example.org','nativeImageOverrides':{'signer':{'tag':'candidate'}}}
        flow=m.build_flow(config);node=next(x for x in flow if x['type']=='OCM-W-Stack')
        self.assertIn('candidate',node['nativeImageOverrides']);self.assertTrue(all(not x['once'] for x in flow if x['type']=='inject'))
        config['uiAdminPassword']='do-not-export'
        with self.assertRaises(ValueError):m.build_flow(config)

if __name__=='__main__':unittest.main()
