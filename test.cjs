'use strict';
const test=require('node:test'), a=require('node:assert/strict'), {check,audit,compareETH}=require('./core');
const cfg={asset:'RPL',dp:2,batch:'2026-11',rates:'month,rate\n2026-09,1.77\n2026-10,1.73\n2026-11,1.36',lines:'id,date,usd,draft\nGMC-01,2026-09,197.35,111.50'};
const go=(changes)=>check({...cfg,...changes});
const one=(s)=>go({lines:s});
test('reported November 2026 case',()=>{let r=go();a.equal(r.due,'145.11');a.equal(r.short,'33.61');a.equal(r.gap,'33.61');a.deepEqual(r.rows[0].matches,['2026-09']);a.deepEqual(r.rows[0].flags,['MONTH','LOW'])});
test('hypothetical correction',()=>a.equal(one('X,2026-11,197.35,145.11').issues,0));
test('wrong month even with right amount',()=>a.deepEqual(one('X,2026-09,197.35,145.11').rows[0].flags,['MONTH']));
test('correct date but stale computation',()=>a.deepEqual(one('X,2026-11,197.35,111.50').rows[0].matches,['2026-09']));
test('distinct months with same rate kept as ambiguous',()=>a.deepEqual(go({rates:'2026-11,1.36\n2026-08,1.77\n2026-09,1.77'}).rows[0].matches,['2026-08','2026-09']));
test('trim, BOM, TSV, reorder headers',()=>a.equal(one('\uFEFFdraft\tdate\tid\tusd\r\n145.11\t2026-11-01\tXY\t197.35').issues,0));
test('exclude all occurrences of a duplicated ID',()=>{const r=one('A,2026-11,1.36,1\na,2026-11,1.36,1\nb,2026-11,2.72,2');a.equal(r.excluded,2);a.equal(r.usd,'2.72');a.equal(r.due,'2.00')});
test('duplicate pricing month rejected',()=>a.throws(()=>go({rates:'2026-11,1.36\n2026-11,1.35'}),/RATE/));
test('missing batch price fails closed',()=>a.throws(()=>go({rates:'2026-10,1.36'}),/NO_RATE/));
test('reject zero, negative and exponential rates',()=>{for(const v of ['0','-1','1e2','2,000','NaN','1.1111111111111'])a.throws(()=>go({rates:'2026-11,'+v}))});
test('reject invalid USD, dates and tokens',()=>{for(const row of ['a,2026-11-31,1,1','b,2026-11,1.001,1','c,2026-11,1,1.001','d,2026-11,1,-1','e,2026-11,0,1','f,2026-11,1,','g,2026-11,1e3,1','h,2026-10-06,1,NaN'])a.equal(one(row).excluded,1)});
test('zero draft caught',()=>a.equal(one('x,2026-11,1.36,0').short,'1.00'));
test('zero due to rounding triggers a review',()=>a.equal(go({lines:'x,2026-11,0.01,0',rates:'2026-11,9999'}).issues,1));
test('round half up per row',()=>a.equal(go({lines:'x,2026-11,1,0.13\ny,2026-11,1,0.13',rates:'2026-11,8'}).due,'0.26'));
test('reject malformed rows, oversized batches and wrong precision',()=>{for(const lines of ['','id,date,usd,draft','x,2026-11,2,2,3','"x,2026-11,1,1','x,2026-11,1,1\n'.repeat(501)])a.throws(()=>one(lines));a.throws(()=>go({dp:19}))});
test('audit includes line numbers and blocks formula-like IDs and dates',()=>{const csv=audit(one('=2+3,@SUM,12,12'));a.ok(!csv.includes('=2+3'));a.ok(!csv.includes('@SUM'));a.ok(csv.includes('ID|DATE'));a.ok(audit(go()).includes('"33.61"'))});
const eth=go({asset:'ETH',dp:18,rates:'2026-11,2000',lines:'A,2026-11,100,0.049999999999999999\nB,2026-11,50,0.025000000000000001'});
const packet=(arr,chainId='1')=>JSON.stringify({chainId,transactions:arr.map(value=>({value}))});
const vals=['25000000000000000','50000000000000000'];
test('two opposite wei errors do not cancel in the exception totals',()=>{a.equal(eth.gap,'0.000000000000000000');a.equal(eth.issues,2);a.equal(eth.short,'0.000000000000000001');a.equal(eth.short,eth.over);a.equal(eth.rate,'2000')});
test('order independent amount counts',()=>a.deepEqual(compareETH(eth,packet(vals)),{missing:0,extra:0}));
test('repeated amount counted, no set collapse',()=>a.deepEqual(compareETH(eth,packet([vals[0],vals[0]])),{missing:1,extra:1}));
test('same total, mismatched amounts in wei',()=>a.deepEqual(compareETH(eth,packet(['24999999999999999','50000000000000001'])),{missing:2,extra:2}));
test('reject unsupported inputs for amount list',()=>{for (const payload of ['{}','{',packet([],1),packet(vals,'8453'),packet([120]),packet(['-1']),packet(['1e18']),packet(['1'.repeat(79)]),JSON.stringify({chainId:'1',transactions:[{value:'1',data:'abcd'}]})])a.throws(()=>compareETH(eth,payload));a.throws(()=>compareETH(go(),packet(vals)))});
test('500 rows, independent integer total',()=>{const r=one(Array.from({length:500},(_,i)=>i+',2026-11,1.36,1').join('\n'));a.equal(r.n,500);a.equal(r.issues,0);a.equal(r.due,'500.00')});
test('quoted CSV with extra sheet columns and a comma',()=>{
 const r=one('Memo,USD,Date,ID,Draft\n"total, ""old""","197.35","2026-09","case-01","111.50"');
 a.equal(r.gap,'33.61'); a.ok(!audit(r).includes('total'));
});
test('refuse ambiguous or truncated sheet exports',()=>{
 for(const data of ['id,id,date,usd,draft\na,b,2026-11,2,2','memo,id,date,usd,draft\na,2026-11,1,2','id,date,usd,draft\n"a"b,2026-11,1,2','id,date,usd,draft\n"a\nb",2026-11,1,2'])a.throws(()=>one(data),/COLUMNS/);
});
test('exact character-sensitive rates and large token amounts',()=>{
 const r=go({asset:'ETH',dp:18,rates:'2026-11,1',lines:'AX,2026-11,12000.01,12000.009999999999999999'});
 a.equal(r.short,'0.000000000000000001');
});
test('batch month, asset and input sizes are bounded',()=>{
 a.throws(()=>go({batch:'2026-11-03'}));a.throws(()=>go({asset:'ETH2'}));a.throws(()=>one('x'.repeat(200001)));
});

test('no implied USDC peg',()=>a.equal(go({asset:'USDC',dp:6,rates:'2026-11,0.99',lines:'x,2026-11,99,100'}).issues,0));
test('USDT one micro-unit',()=>a.equal(go({asset:'USDT',dp:6,rates:'2026-11,1',lines:'x,2026-11,10,9.999999'}).short,'0.000001'));
test('reject unsupported stablecoin precision',()=>a.throws(()=>go({asset:'USDC',dp:7}),/STABLE_DP/));
test('counts do not expose sample data',()=>a.deepEqual(require('./core').feedback(go()),{version:'0.3',rows:1,review:1,excluded:0,flags:{MONTH:1,LOW:1}}));
test('exclude confidential invalid input from feedback',()=>a.ok(!JSON.stringify(require('./core').feedback(one('personal-ref,hidden,private,secret'))).includes('personal-ref')));
