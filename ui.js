'use strict';
const $=id=>document.getElementById(id);
let en=location.hash==='#en'||(location.hash!=='#zh'&&!/^zh/i.test(navigator.language)), mode='gmc', report=null, filtered=false;
let revision=0;
const t=(cn,eng)=>en?eng:cn;
const x=(id,v)=>$(id).textContent=v;
const fieldIDs=['batch','rates','asset','dp','lines'];
const msgs={
 STABLE_DP:['稳定币结算小数位不能超过 6。','Choose at most 6 places for stablecoins.'],
 ID:['行号无效','Invalid ID'],DUP:['行号重复','Duplicate ID'],DATE:['日期无效','Bad date'],USD:['美元金额无效','Invalid USD'],DRAFT:['数量或精度无效','Invalid amount / precision'],
 LOW:['少付','Short'],HIGH:['多付','Excess'],MONTH:['月份不符','Wrong month'],ROUNDS_ZERO:['舍入为零','Rounds to zero'],
 BATCH:['批次月份应为 YYYY-MM','Batch must be YYYY-MM'],COLUMNS:['列数或分隔符有误，请按示例粘贴。','Column or delimiter error. Use the sample layout.'],
 NUMBER:['请核对汇率格式','Check the price format'],ZERO:['单价必须为正数','Rate must be positive'],PRECISION:['精度有误。单价至多 12 位小数，结算精度 0–18。','Check precision. Price up to 12 decimals, token precision 0–18.'],
 RATE:['月份重复或格式错误','Duplicate or invalid rate month'],NO_RATE:['缺少批次月份的汇率','No rate for batch month'],SIZE:['输入过长或超过 500 行','Input too long or more than 500 rows'],EMPTY:['缺少输入数据','Missing data'],
 JSON:['JSON 格式错误','Invalid JSON'],SCOPE:['仅支持无剔除行的 ETH 批次及样例格式的主网原生金额清单。','Requires a complete ETH batch and a mainnet native value list in the supported format.']
};
const msg=k=>msgs[k]?.[en?1:0]||t('输入不受支持','Unsupported input');
const setLang=()=>{
 document.documentElement.lang=en?'en':'zh-CN';
 document.querySelectorAll('[data-en]').forEach(el=>{if(el.dataset.cn===undefined)el.dataset.cn=el.textContent;el.textContent=t(el.dataset.cn,el.dataset.en)});
 x('lang',t('English','中文'));
};
function example(which){
 if(mode==='custom'&&$('lines').value.trim()&&!confirm(t('将用示例覆盖当前输入，继续吗？','Replace the current rows with a sample?')))return;
 revision++; x('sourceNote','');
 lastAsset=which==='eth'?'ETH':'RPL';
 const eth=which==='eth',fix=which==='fixed';
 const data=eth?{batch:'2026-11',asset:'ETH',dp:18,rates:'month,rate\n2026-10,2500\n2026-11,2000',
 lines:'id,date,usd,draft\nA1,2026-11-08,100,0.049999999999999999\nA2,2026-11-08,50,0.025000000000000001\nA3,2026-11-08,25,0.0125'}:
 {batch:'2026-11',asset:'RPL',dp:2,rates:'month,rate\n2026-09,1.77\n2026-10,1.73\n2026-11,1.36',
 lines:'id,date,usd,draft\nGMC-01,'+(fix?'2026-11,197.35,145.11':'2026-09,197.35,111.50')};
 fieldIDs.forEach(id=>$(id).value=data[id]);
 $('packet').value=eth?'{"chainId":"1","transactions":[{"value":"49999999999999999"},{"value":"25000000000000001"},{"value":"12500000000000000"}]}':'';
 mode=which;run(false);
}
function fmt(v){
 if(v==null)return '—';
 const [left,right]=v.split('.');
 return left.replace(/\B(?=(?:\d{3})+$)/g,',')+(right===undefined?'':'.'+right);
}
function td(row,value,cl=''){const cell=document.createElement('td');cell.className=cl;cell.textContent=value;row.appendChild(cell)}
function render(){
 if(!report)return;
 const r=report, hist=mode==='gmc', corrected=mode==='fixed', gross=r.n-r.excluded;
 const units=r.asset;
 x('intro',hist?t('Rocket Pool GMC · 2026 年 11 月公开更正复算，非链上回执。','Rocket Pool GMC · Reconstruction of the Nov 2026 correction from published figures.'):
 corrected?t('假设更正后重算，仅演示，不代表已补发。','Hypothetical corrected line. No subsequent payment is asserted.'):
 mode==='eth'?t('模拟批次 · 两笔各差 1 wei，净额仍为零。汇率为演示假设。','Synthetic ETH batch · Two opposite 1 wei errors. Rates are illustrative.'):
 t('自定义核对 · 仅使用输入数据，未向外部查询。','Custom review · No external lookups.'));
 $('hero').classList.toggle('ok',!r.issues);$('verdict').className='tag '+(r.issues?'review':'clean');
 x('verdict',r.issues?t(r.issues+' 行待复核','Review '+r.issues+' / '+r.n):t('算术相符','Arithmetic matches'));
 x('period',r.batch+'  /  '+units);x('key',t('净差额（应付 − 表中金额）','Net gap (expected − entered)'));
 function amount(s,sign=false){
   if(!gross)return '—';
   const val=BigInt(s.replace('.',''));
   const prefix=sign&&val>0n?'+':'';
   const wei=val*10n**BigInt(18-r.dp);
   if(units==='ETH'&&val!==0n&&wei>-1000000000000n&&wei<1000000000000n)return prefix+fmt(String(wei))+' wei';
   return prefix+fmt(units==='ETH'&&s.includes('.')?s.replace(/\.?0+$/,''):s);
 }
 x('gap',amount(r.gap,true));
 x('sub',r.excluded?t('已剔除 '+r.excluded+' 行，合计不完整',r.excluded+' excluded · Partial totals only'):t('计算 '+gross+' 行 · 小数位 '+r.dp,gross+' included · '+r.dp+' decimal places'));
 for (const id of ['over','short'])x(id,amount(r[id]));
 for (const id of ['gap','over','short'])$(id).classList.toggle('long',$(id).textContent.length>13);
 for (const id of ['due','draft'])x(id,gross?fmt(r[id]):'—');
 x('unit',units+'  ·  $'+fmt(r.rate));x('draftLabel',hist?t('报告记录的已付数量','Reported payment'):t('原表拟付数量','Draft amount'));
 const a=BigInt(r.draft.replace('.','')),b=BigInt(r.due.replace('.','')),max=(a>b?a:b)||1n;
 $('bar1').style.width=Number(a*10000n/max)/100+'%';$('bar2').style.width=Number(b*10000n/max)/100+'%';
 $('reason').classList.toggle('warn',r.issues>0);
 x('reason',hist?t('197.35 美元按 9 月单价 1.77 折算为 111.50 RPL，按 11 月单价 1.36 应为 145.11 RPL。','The $197.35 stipend gives 111.50 RPL at September’s $1.77 rate and 145.11 RPL at November’s $1.36 rate.'):
 corrected?t('将定价月份改为 11 月并重算，原差额消失。','Using November for both the row and the batch resolves the arithmetic discrepancy.'):
 r.excluded?t('请先处理所有剔除项。不要把部分合计当作完整批次。','Resolve every excluded row. Totals cover only included lines.'):
 r.issues?t('逐项检查定价月份和数量。相反方向的差额会互相抵消。','Check each pricing month and amount. Opposite errors can offset each other.'):
 t('每行月份和金额均符合输入的规则。请独立核实汇率来源和收款人。','Rows agree with the supplied policy. Verify rate source and recipients separately.'));
 $('refs').hidden=!(hist||corrected);x('fix',hist?t('查看校正示例 →','Try correction →'):t('还原公开案例','Restore original'));
 x('tableTitle',t('逐行核对','Line review')+' · '+r.n);
 const h=$('thead');h.replaceChildren();[t('行号','Line ID'),t('定价日期','Rate date'),'USD',t('表中数量','Entered'),t('应付数量','Expected'),t('差额','Gap'),t('核对结果','Checks')].forEach((v,i)=>{const el=document.createElement('th');el.textContent=v;if(i>=2&&i<=5)el.className='num';h.appendChild(el)});
 x('filter',filtered?t('显示全部','Show all'):t('仅看异常','Issues only'));$('filter').disabled=!r.issues;
 const body=$('body');body.replaceChildren();
 for (const d of r.rows){
   if(filtered&&!d.flags.length)continue;
   const tr=document.createElement('tr');td(tr,(d.flags.includes('ID')?'#'+d.i:d.id),'mono');td(tr,d.flags.includes('DATE')?'—':d.date);
   for(const k of ['usd','draft','due','gap'])td(tr,fmt(d[k]),'num'+(k==='gap'&&d.flags.length?' status':''));
   let note=d.flags.map(msg).join(' · ')||t('相符','Match');
   if(d.matches.length)note+=t(' · 金额也符合 ',' · Fits ')+d.matches.slice(0,3).join(', ')+(d.matches.length>3?' …':'');
   td(tr,note,d.flags.length?'status':'good');body.appendChild(tr);
 }
 x('details',t('纳入的美元合计 $','Included USD $')+fmt(r.usd)+t('。表中代币单位为 ',' · Token amounts in ')+r.asset+t('。按行四舍五入。导出包含全部行，长小数建议用 JSON 保存。',' · Half-up per row. Exports include all rows. Prefer JSON for exact decimals.'));
 $('wei').hidden=r.asset!=='ETH';$('view').hidden=false;$('dirty').hidden=true;
}
function invalidate(){
 revision++;x('sourceNote','');
 report=null;mode='custom';$('view').hidden=true;$('dirty').hidden=false;
 $('wei').hidden=true;x('intro','');x('err','');x('compareMsg','');$('packet').value='';
}
function run(jump){
 filtered=false;x('err','');x('compareMsg','');
 const cfg=Object.fromEntries(fieldIDs.map(id=>[id,$(id).value]));
 try{
   if(!/^(?:[0-9]|1[0-8])$/.test(cfg.dp))throw Error('PRECISION');
   cfg.dp=Number(cfg.dp);report=RateProof.check(cfg);render();if(jump)window.scrollTo(0,0);
 }catch(e){invalidate();$('inputs').open=true;x('err',msg(e.message))}
}
$('lang').onclick=()=>{en=!en;setLang();render();x('compareMsg','');if(!report&&$('err').textContent)run(false)};
$('demo').onclick=()=>example('gmc');$('eth').onclick=()=>example('eth');
$('fix').onclick=()=>example(mode==='fixed'?'gmc':'fixed');
$('filter').onclick=()=>{filtered=!filtered;render()};
$('editBtn').onclick=()=>{$('inputs').open=true;$('inputs').scrollIntoView();$('lines').focus();$('lines').select()};
fieldIDs.forEach(id=>$(id).addEventListener('input',invalidate));
$('run').onclick=()=>run(true);
$('clear').onclick=()=>{for(const id of ['lines','rates','batch'])$(id).value='';invalidate();$('batch').focus()};
function download(data,name,mime){
 const url=URL.createObjectURL(new Blob([data],{type:mime+';charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download=name;a.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function stem(){return 'RateProof-'+mode+'-'+report.batch+'-'+report.asset}
$('export').onclick=()=>{if(report)download(RateProof.audit(report),stem()+'.csv','text/csv')};
$('json').onclick=()=>{if(report)download(JSON.stringify({sample:mode,report},null,2),stem()+'.json','application/json')};
$('template').onclick=()=>download('id,date,usd,draft\r\nexample-01,2026-11,197.35,111.50\r\n','RateProof-example-RPL.csv','text/csv');
$('loadRows').onclick=()=>$('localFile').click();
$('localFile').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 const seq=++revision;
 try{
   if(file.size>200000||!/\.(csv|tsv|txt)$/i.test(file.name))throw Error();
   const raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
   if(seq!==revision)return;
   if(!raw.trim()||raw.includes('\u0000'))throw Error();
   if(mode==='custom'&&$('lines').value.trim()&&!confirm(t('覆盖当前付款明细？','Replace the current payout rows?')))return;
   $('lines').value=raw;invalidate();
   x('sourceNote',t('已载入。核对批次单价后点击“开始核对”。','Rows loaded. Check the price before running.'));
 }catch{if(seq===revision){invalidate();x('err',t('无法导入。请选择 200 KB 内、UTF-8 编码的 CSV、TSV 或 TXT。原输入已保留。','Import failed. Choose a UTF-8 CSV, TSV or TXT up to 200 KB. Previous entries retained.'))}}
};
$('packet').oninput=()=>x('compareMsg','');
$('match').onclick=()=>{
 if(!report)return;
 try{const {missing,extra}=RateProof.compareETH(report,$('packet').value);
 x('compareMsg',t('缺少应付金额 '+missing+' 笔，额外金额 '+extra+' 笔。仅比对数值与出现次数。',missing+' expected amounts missing, '+extra+' extra. Amount counts only.'))}
 catch(e){x('compareMsg',msg(e.message))}
};
let lastAsset='RPL';
$('asset').addEventListener('change',()=>{
 const token=$('asset').value;
 if(token===lastAsset)return;
 lastAsset=token;
 $('dp').value=token==='ETH'?'18':token==='RPL'?'2':'6';
 $('rates').value='month,rate\n';
 invalidate();
 x('sourceNote',t('已清除旧汇率。请复核明细币种并输入新汇率。','Prices cleared. Verify the payout units and enter new rates.'));
});
$('safeReport').onclick=()=>{
 if(report)download(JSON.stringify(RateProof.feedback(report),null,2),'RateProof-counts.json','application/json');
};
setLang();example('gmc');
