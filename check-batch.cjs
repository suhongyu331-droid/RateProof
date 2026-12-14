'use strict';
// Local non-interactive checks for a payment preparer. Results go to stdout only.
const {readFileSync}=require('node:fs'),{check,audit,compareETH}=require('./core');
try {
  const [batch,asset,digits,ratefile,linefile,amountfile,...extra]=process.argv.slice(2);
  if (!linefile||!/^(?:[0-9]|1[0-8])$/.test(digits)||extra.length)throw Error('Usage: node check-batch.cjs YYYY-MM RPL|ETH|USDC|USDT places rates.txt rows.txt [value-list.json]');
  const read=s=>readFileSync(s,'utf8').replace(/^\uFEFF/,'');
  const report=check({batch,asset,dp:Number(digits),rates:read(ratefile),lines:read(linefile)});
  let review=report.issues>0;
  if(amountfile){
    const c=compareETH(report,read(amountfile));console.error('Value counts only:',c);
    review ||= !!(c.missing||c.extra);
  }
  console.error('Included:',report.n-report.excluded,'Excluded:',report.excluded,'Review:',report.issues,
    'Short:',report.short,'Over:',report.over,report.asset);
  process.stdout.write(audit(report));
  process.exitCode=review?1:0;
} catch(e) {console.error('Input error:', e.code||e.message);process.exitCode=2}
