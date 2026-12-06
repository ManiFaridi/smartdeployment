#!/usr/bin/env python3
"""Run live BDD on a separately deployed review instance, without silent skips."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
from datetime import datetime, timezone


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=False, mode=0o700)
    report = {'startedAt': datetime.now(timezone.utc).isoformat(), 'passed': False,
              'testSourceRevision': os.environ.get('GITHUB_SHA'),
              'operatorDeclaredDeployedRevision': os.environ.get('OCM_DEPLOYED_REVISION'),
              'suites': [], 'scope': 'Live API evidence; no browser, clean-install or principal-acceptance claim.'}
    try:
        selected = os.environ.get('SELECTED_SUITE', 'all')
        if selected not in ('all', 'functional', 'cross-ocm', 'clearing'):
            raise ValueError('Unknown suite selection.')
        suites = ['functional', 'cross-ocm', 'clearing'] if selected == 'all' else [selected]
        if not os.environ.get('OCM_DEPLOYED_REVISION'):
            raise ValueError('OCM_DEPLOYED_REVISION is required; record the actual deployed source revision.')
        with tempfile.TemporaryDirectory(prefix='ocm-bdd-inputs-') as private:
            env = dict(os.environ)
            for suite, variable in [('functional', 'REFRESH_BODY'), ('clearing', 'CLEARING_INPUTS')]:
                if suite not in suites:
                    continue
                raw = env.get('OCM_' + variable + '_JSON')
                if not raw:
                    raise ValueError('Missing OCM_' + variable + '_JSON; live evidence cannot be skipped.')
                try:
                    value = json.loads(raw)
                except json.JSONDecodeError:
                    raise ValueError('Invalid JSON in OCM_' + variable + '_JSON.') from None
                target = Path(private) / (variable.lower() + '.json')
                target.write_text(json.dumps(value), encoding='utf-8')
                target.chmod(0o600)
                env['OCM_' + variable + '_FILE'] = str(target)
            # Secret input JSON is not inherited unnecessarily by child processes.
            env.pop('OCM_REFRESH_BODY_JSON', None)
            env.pop('OCM_CLEARING_INPUTS_JSON', None)
            for suite in suites:
                destination = output / suite
                with (output / (suite + '.log')).open('w', encoding='utf-8') as log:
                    result = subprocess.run([sys.executable, str(Path(__file__).with_name('run.py')),
                                             '--suite', suite, '--output', str(destination)],
                                            env=env, stdout=log, stderr=subprocess.STDOUT, check=False)
                summary_path = destination / 'summary.json'
                summary = json.loads(summary_path.read_text()) if summary_path.exists() else {}
                report['suites'].append({'suite': suite, 'exitCode': result.returncode,
                                        'passed': result.returncode == 0 and summary.get('passed') is True,
                                        'selectedScenarios': summary.get('selectedScenarios')})
                if not report['suites'][-1]['passed']:
                    raise ValueError('Live suite failed: ' + suite + '. First evidence retained; no retry.')
        report['passed'] = True
    except (ValueError, OSError) as error:
        # Never include credentials, input payloads or subprocess output in this summary.
        report['failure'] = str(error) if isinstance(error, ValueError) else 'Live runner setup or execution failed.'
    finally:
        report['finishedAt'] = datetime.now(timezone.utc).isoformat()
        (output / 'ci-summary.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
    print('Live BDD: ' + ('PASS' if report['passed'] else 'FAIL'))
    if report.get('failure'):
        print(report['failure'])
    return 0 if report['passed'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
