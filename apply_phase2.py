"""Run from repository root after copying feature_contract.py here."""
from pathlib import Path
from feature_contract import FEATURES, TARGET
import ast
train = Path('train.py')
app = Path('app.py')
s = train.read_text(encoding='utf-8')
a = app.read_text(encoding='utf-8')
start = s.index('BASE=')
end = s.index('def load(', start)
old = s[start:end]
# Verify exact feature ordering before changing the source of truth.
ns = {}
for node in ast.parse(old).body:
    if isinstance(node, ast.Assign) and isinstance(node.targets[0], ast.Name) and node.targets[0].id in {'BASE','WQ','TARGET'}:
        ns[node.targets[0].id] = ast.literal_eval(node.value)
assert ns['BASE'] + ns['WQ'] == FEATURES and ns['TARGET'] == TARGET, 'Existing feature definitions differ; aborting'
s = s[:start] + 'from feature_contract import BASE,WQ,FEATURES,TARGET,validate_features\n' + s[end:]
needle = "d['month_cos']=np.cos(2*np.pi*dt.dt.month/12); return d"
assert needle in s, 'Unexpected train.load implementation'
s = s.replace(needle, "d['month_cos']=np.cos(2*np.pi*dt.dt.month/12); validate_features(d); return d", 1)
needle = "@app.get('/api/metrics')"
assert needle in a and '/api/feature-contract' not in a, 'Unexpected app.py state'
a = a.replace(needle, "from feature_contract import contract\n@app.get('/api/feature-contract')\ndef feature_contract(): return contract()\n" + needle, 1)
compile(s, str(train), 'exec'); compile(a, str(app), 'exec')
train.write_text(s, encoding='utf-8'); app.write_text(a, encoding='utf-8')
print('Phase 2 integration applied. No model artifacts changed.')
