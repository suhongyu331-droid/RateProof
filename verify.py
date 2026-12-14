"""Cross-check the JS engine against an unrelated Python decimal implementation, offline."""
from decimal import Decimal as D, localcontext, ROUND_HALF_UP
from pathlib import Path
import json, random, subprocess
RNG = random.Random(4127)
cases = []
expected = []
with localcontext() as ctx:
    ctx.prec = 100
    for dp in range(19):
        for rate in ("0.000000000137", "1.36", "1.77", "2000", "90872.129157", "8"):
            lines, amounts = [], []
            for i in range(50):
                usd = D(RNG.randrange(1, 10**15)) / 100
                lines.append(f"R{i},2026-11,{usd:f},0")
                y = (usd / D(rate)).quantize(D(1).scaleb(-dp),rounding=ROUND_HALF_UP)
                amounts.append(f"{y:.{dp}f}")
            cases.append(dict(batch="2026-11", asset="ETH", dp=dp, rates="2026-11,"+rate, lines="\n".join(lines)))
            expected.append(amounts)
driver="""const {check}=require('./core');
const cases=JSON.parse(require('node:fs').readFileSync(0,'utf8'));
process.stdout.write(JSON.stringify(cases.map(c=>check(c).rows.map(x=>x.due))))"""
actual=json.loads(subprocess.run(["node","-e",driver],input=json.dumps(cases),text=True,
                     capture_output=True,cwd=Path(__file__).resolve().parent,check=True).stdout)
if actual!=expected:
    raise ValueError("Mismatch with Python Decimal")
print(f"{sum(map(len,actual))} matching results across 19 precision settings and 6 prices.")
