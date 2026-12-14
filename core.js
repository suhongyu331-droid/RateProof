/* RateProof, local payout arithmetic. Decimal input only. No network or signing layer. */
'use strict';
const RateProof = (() => {
  const MAX_ROWS = 500, MAX_BYTES = 200000;
  const pow = n => 10n ** BigInt(n);
  function fail(message){ throw Error(message) }
  function decimal(s, n, positive=false){
    if(typeof s !== 'string' || !/^(?:0|[1-9]\d{0,17})(?:\.\d{1,18})?$/.test(s))fail('NUMBER');
    const [whole, frac=''] = s.split('.');
    if (frac.slice(n).replace(/0/g,'')) fail('PRECISION');
    const amount=BigInt(whole+frac.slice(0,n).padEnd(n,'0'));
    if(positive && amount===0n) fail('ZERO');
    return amount;
  }
  function fixed(x,n) {
    const a=(x<0n?-x:x).toString().padStart(n+1,'0');
    return (x<0n?'-':'')+(n ? a.slice(0,-n)+'.'+a.slice(-n) : a);
  }
  function month(s) {
    const m=/^([12]\d{3})-(0[1-9]|1[0-2])(?:-(0[1-9]|[12]\d|3[01]))?$/.exec(s);
    if (!m || (m[3]&&Number(m[3])>new Date(Date.UTC(+m[1],+m[2],0)).getUTCDate())) fail('DATE');
    return s.slice(0,7);
  }
  // Single-line fields only. Keep the source line number, reject a partial or malformed row.
  function splitLine(line,sep){
    const out=[]; let part='',inside=false,closed=false;
    for(let i=0;i<line.length;i++){
      const c=line[i];
      if(inside){
        if(c!=='"')part+=c;
        else if(line[i+1]==='"'){part+='"';i++}
        else{inside=false;closed=true}
      }else if(c===sep){out.push(part.trim());part='';closed=false}
      else if(c==='"'&&!closed&&!part){inside=true}
      else if(closed||c==='"')fail('COLUMNS');
      else part+=c;
    }
    if(inside)fail('COLUMNS');
    out.push(part.trim());return out;
  }
  function read(raw,names){
    if(typeof raw!=='string'||raw.length>MAX_BYTES)fail('SIZE');
    const lines=raw.replace(/^\uFEFF/,'').split(/\r\n?|\n/).map((line,i)=>({line,i:i+1})).filter(v=>v.line.trim());
    if(!lines.length)fail('EMPTY');
    const sep=lines[0].line.includes('\t')?'\t':',';
    for(const row of lines) {
      if(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(row.line))fail('COLUMNS');
      row.cells=splitLine(row.line,sep);
      if(row.cells.length>50)fail('COLUMNS');
    }
    const head=lines[0].cells.map(x=>x.toLowerCase());
    if(names.every(s=>head.includes(s))){
      if(names.some(s=>head.indexOf(s)!==head.lastIndexOf(s)))fail('COLUMNS');
      lines.shift();
      for(const row of lines){
        if(row.cells.length!==head.length)fail('COLUMNS');
        row.cells=names.map(s=>row.cells[head.indexOf(s)]);
      }
    }else if(lines.some(r=>r.cells.length!==names.length))fail('COLUMNS');
    if(!lines.length)fail('EMPTY');
    if(lines.length>MAX_ROWS)fail('SIZE');
    return lines;
  }
  function calc(usdCents, rate, dp) {
    const a=usdCents*pow(dp+12), b=100n*rate;
    return (2n*a+b)/(2n*b);
  }
  function check(o) {
    if(!['ETH','RPL','USDC','USDT'].includes(o.asset))fail('ASSET');
    if(!Number.isInteger(o.dp)||o.dp<0||o.dp>18)fail('PRECISION');
    if(!/^\d{4}-\d{2}$/.test(o.batch))fail('BATCH');
    const batch=month(o.batch), dp=o.dp;
    if(['USDC','USDT'].includes(o.asset)&&dp>6)fail('STABLE_DP');
    const rates=new Map();
    for (const {cells:[m,v]} of read(o.rates,['month','rate'])){
      if(month(m)!==m||rates.has(m))fail('RATE');
      rates.set(m,decimal(v,12,true));
    }
    if (!rates.has(batch))fail('NO_RATE');
    const rate=rates.get(batch);
    const data=read(o.lines,['id','date','usd','draft']);
    const seen=new Map();
    for (const {cells:[id]} of data)seen.set(id.toLowerCase(),(seen.get(id.toLowerCase())||0)+1);
    let usd=0n, due=0n, stated=0n, short=0n, over=0n, excluded=0;
    const rows=data.map(({i,cells:[id,date,dollars,draft]})=>{
      const flags=[];
      const result={i,id,date,flags,matches:[],usd:null,draft:null,due:null,gap:null};
      if(!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,47}$/.test(id))flags.push('ID');
      if(seen.get(id.toLowerCase())>1)flags.push('DUP');
      try{if(month(date)!==batch)flags.push('MONTH')}catch{flags.push('DATE')}
      let u,x;
      try{u=decimal(dollars,2,true)}catch{flags.push('USD')}
      try{x=decimal(draft,dp)}catch{flags.push('DRAFT')}
      if(flags.some(f=>f!=='MONTH')){excluded++;return result}
      const y=calc(u,rate,dp), delta=y-x;
      usd+=u; due+=y; stated+=x;
      if(y===0n)flags.push('ROUNDS_ZERO');
      if(delta>0n){flags.push('LOW'); short+=delta}
      if(delta<0n){flags.push('HIGH'); over-=delta}
      if(delta!==0n)for(const [m,v] of rates)if(m!==batch&&calc(u,v,dp)===x)result.matches.push(m);
      return {...result,usd:fixed(u,2),draft:fixed(x,dp),due:fixed(y,dp),gap:fixed(delta,dp)};
    });
    const issues=rows.filter(r=>r.flags.length).length;
    return {batch,asset:o.asset,dp,rate:fixed(rate,12).replace(/\.?0+$/,''),rows,issues,excluded,
      n:rows.length,usd:fixed(usd,2),due:fixed(due,dp),draft:fixed(stated,dp),
      short:fixed(short,dp),over:fixed(over,dp),gap:fixed(due-stated,dp)};
  }
  // Off-chain comparison of value multiplicities only. Never evaluates recipient, bytecode, calls, or authority.
  function compareETH(report,raw) {
    if(report.asset!=='ETH'||report.excluded)fail('SCOPE');
    if(typeof raw!=='string'||raw.length>MAX_BYTES)fail('SIZE');
    let obj; try {obj=JSON.parse(raw)}catch{fail('JSON')}
    if(!obj||!['1',1].includes(obj.chainId)||!Array.isArray(obj.transactions)||
        obj.transactions.length===0||obj.transactions.length>MAX_ROWS)fail('SCOPE');
    const counts=new Map();
    const add=(s,n)=>counts.set(s,(counts.get(s)||0)+n);
    for(const r of report.rows)add(String(decimal(r.due,18)),1);
    for(const t of obj.transactions){
      if(!t||typeof t.value!=='string'||!/^(0|[1-9]\d{0,77})$/.test(t.value)||BigInt(t.value)>=2n**256n||
          ![null,undefined,'','0x'].includes(t.data)||t.contractMethod!=null||t.contractInputsValues!=null||
          (t.operation!=null&&![0,'0'].includes(t.operation)))fail('SCOPE');
      add(t.value,-1);
    }
    let missing=0,extra=0;
    for (const v of counts.values()){if(v>0)missing+=v;else extra-=v}
    return {missing,extra};
  }
  function audit(r){
    const head=['source_line','ref','row_date','batch','usd','asset','policy_rate','precision','draft','expected','expected_minus_draft','flags','other_matching_months'];
    const data=r.rows.map(x=>[x.i,/^[A-Za-z0-9][A-Za-z0-9_.-]{0,47}$/.test(x.id)?x.id:'[invalid]',
      x.flags.includes('DATE')?'[invalid]':x.date,r.batch,x.usd,r.asset,r.rate,r.dp,x.draft,x.due,x.gap,x.flags.join('|')||'MATCH',x.matches.join('|')]);
    return [head,...data].map(row=>row.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n')+'\r\n';
  }
  function feedback(r){
    // Allowlist only counts. Never interpolate fields from a pasted row.
    const codes=['ID','DUP','DATE','MONTH','USD','DRAFT','LOW','HIGH','ROUNDS_ZERO'];
    const counts=codes.map(c=>[c,r.rows.filter(x=>x.flags.includes(c)).length]).filter(x=>x[1]);
    return {version:'0.3',rows:r.n,review:r.issues,excluded:r.excluded,flags:Object.fromEntries(counts)};
  }
  return {check,compareETH,audit,feedback};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=RateProof;
