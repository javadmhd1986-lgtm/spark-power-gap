// Build a portable replay of saved evidence. Run with node demo.mjs.
import {readFileSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const here = f => new URL(f, import.meta.url);
const bytes = f => readFileSync(here(f+'.json'));
const read = f => JSON.parse(bytes(f));
const report = read('skill-review/report');
const gap = report.spark_input;
const original = read('recording'), replay = read('replay');
const raw = ['replay','control'].map(x=>read('evidence/'+x));
const checked = ['replay','control'].map(x=>read('evidence/checked-'+x));
const removed = original.filter(x=>!replay.some(y=>y.sample===x.sample)).map(x=>x.sample);
assert.deepEqual(removed, [4,5,6,7,8]);
assert.deepEqual(gap.missing_samples, removed);
assert.deepEqual(replay, original.filter(x=>!removed.includes(x.sample)));
for (const [i,name] of ['recording','replay'].entries()) {
  assert.equal(createHash('sha256').update(bytes(name)).digest('hex'), report.sha256[name+'.json']);
  assert.equal(report[name].shape[0],[original,replay][i].length);
}
assert.equal(original.length,12);
assert(original.every(x=>x.online===true));
assert.equal(gap.gap_ms,original[8].elapsedMs-original[2].elapsedMs);
assert.equal(report.threshold_ms,2500);
assert.equal(report.baseline_gaps.length,0);
assert.deepEqual(report.replay_gaps,[gap]);
for (const [i,stream] of [replay,original].entries()) {
  const rows = stream.filter(x=>x.sample>=3 && x.sample<=9);
  const ids = rows.map(x=>x.sample);
  const missing = original.slice(2,9).map(x=>x.sample).filter(id=>!ids.includes(id));
  assert(raw[i].prompt.endsWith(rows.map(r=>[r.sample,r.elapsedMs,r.online?'ON':'OFF'].join(' ')).join('\n')));
  assert(checked[i].prompt.endsWith('Missing reports: '+(missing.join(', ')||'none')));
  assert.equal(checked[i].answer,'CHECK_LOGGER');
}
assert(raw[0].answer.includes('1, 2, 4, 5, 6, 7, 8'));
assert(raw[1].answer.includes('AC stayed connected between observations.'));
const payload = JSON.stringify({report,original,replay,raw,checked}).replaceAll('<','\\u003c');
const html = String.raw`<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>Power Gap • Battery log inspector</title>
<style>
:root{color-scheme:dark;--bg:#0c151c;--card:#14232e;--line:#354957;--text:#eef6fa;--dim:#b0c1cb;--blue:#83bde9;--mint:#6de2c2;--amber:#ffc277;--mono:Consolas,'Liberation Mono',monospace}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:17px/1.42 'Segoe UI',Arial,sans-serif}
main{max-width:1220px;margin:auto;padding:21px 35px 18px}
h1,h2,h3,p,pre{margin:0}h1{font-size:clamp(29px,3.5vw,45px);line-height:1.15;font-weight:610;letter-spacing:-1.2px;margin:20px 0 7px}
h2{font-size:22px;line-height:1.25;font-weight:600}
h3{font-size:18px;line-height:1.3}
p{color:var(--dim)}b,strong{color:var(--text)}
code,.kicker,.meta,.tag,.number,.chip,button .num,.legend{font-family:var(--mono)}
header,.row,.brand,nav,.metrics,.pills,footer,.controls,.legend{display:flex;align-items:center;justify-content:space-between;gap:13px}
header{padding-bottom:16px;border-bottom:1px solid var(--line)}
.brand{font-size:22px;font-weight:650;letter-spacing:-.3px}
.brand svg{color:var(--mint);width:46px;height:28px}.kicker, .tag,.meta,.legend{font-size:13px;letter-spacing:.045em}
.kicker{text-transform:uppercase;color:var(--blue);font-weight:600}.tag{font-weight:600;border:1px solid var(--line);padding:4px 10px;border-radius:6px;white-space:nowrap}
.tag,.accent{color:var(--mint)}.caution{color:var(--amber)}.dim,.meta,.legend{color:var(--dim)}
nav{margin:19px 0 16px;gap:7px}
button,summary{cursor:pointer}button{border:1px solid var(--line);border-radius:9px;padding:10px 14px;color:var(--text);background:#12202a;font:600 16px/1.25 'Segoe UI',Arial,sans-serif;transition:background .12s ease}
button:hover{background:#233947}button:focus-visible,summary:focus-visible{outline:2px solid var(--amber);outline-offset:2px}
nav button{display:flex;align-items:center;gap:10px;flex:1;color:var(--dim);padding:12px 18px}
nav .num{font-size:14px;color:var(--blue)}nav button[aria-current=step],.primary{background:var(--mint);border-color:var(--mint);color:#0c2524}
nav button[aria-current=step] .num{color:#1c534b}
.primary:hover{background:#97efd8}.mainpanel,.box{border:1px solid var(--line);border-radius:14px;background:var(--card);padding:21px 23px}
.mainpanel{margin-bottom:15px}
.split{display:grid;grid-template-columns:1fr 1fr;gap:15px}
.split>*{min-width:0}
.box h2,.box p{margin-top:9px}.box p:first-child{margin-top:0}
.label{color:var(--dim);font-size:16px;margin-top:4px}
.metrics{padding:12px 0 6px;align-items:stretch;justify-content:space-evenly;gap:8px}
.metrics>div{flex:1;min-width:0}
.number{font-size:clamp(23px,2.4vw,33px);line-height:1.23;font-weight:600;letter-spacing:-1px}.number small{font-size:16px;font-weight:500;letter-spacing:0}
.hero{font-size:clamp(32px,4vw,52px);line-height:1.18}
.rule{border-top:1px solid var(--line);margin-top:14px;padding-top:14px}
.side{border-left:3px solid var(--amber);padding:5px 0 5px 15px}
.rail{display:grid;grid-template-columns:140px repeat(12,1fr);gap:6px;align-items:stretch;margin-top:18px}
.id{padding:4px 0;text-align:center;color:var(--dim);font:14px var(--mono)}
.id.active{color:var(--mint);font-weight:700}.track{display:flex;align-items:center;font-size:16px;font-weight:600}
.tick{min-width:0;display:flex;align-items:center;justify-content:center;padding:9px 0;color:var(--mint);background:#193d3b;border-radius:6px;border:1px solid #29594f;font:600 15px var(--mono)}
.tick:hover,.tick.selected{background:#24524a}.tick.selected{outline:2px solid var(--text);outline-offset:0}
.tick.skipped{background:repeating-linear-gradient(135deg,#352d24,#352d24 7px,#443527 7px,#443527 9px);color:var(--amber);border:1px dashed #b58b59}
.bracket{grid-column:4/11;text-align:center;border:1px solid var(--amber);border-top:0;margin:3px 0 0;font:14px var(--mono);padding:3px;color:var(--amber);border-radius:0 0 6px 6px}
.legend{justify-content:flex-start;margin-top:13px;letter-spacing:0;flex-wrap:wrap}
.legend span{white-space:nowrap}
table{border-collapse:collapse;width:100%;text-align:left;margin-top:9px;font-size:16px}
th,td{padding:10px 0;border-bottom:1px solid var(--line)}
th{font-size:14px;color:var(--dim);font-weight:500}
th:not(:first-child),td:not(:first-child){text-align:right;font-family:var(--mono)}
td:first-child{color:var(--dim)}
details{margin-top:12px}summary{font-size:15px;color:var(--blue);padding:3px 0}
pre{white-space:pre-wrap;overflow-wrap:anywhere;font:15px/1.35 var(--mono);background:#0b171e;border:1px solid #2a404d;padding:13px 15px;margin-top:12px;border-radius:8px;color:#f5fafc}
footer{margin-top:19px;padding-top:16px;border-top:1px solid var(--line)}
.meta{letter-spacing:0;font-size:14px}.navEnd{font-size:15px;padding:9px 18px}
button[disabled]{opacity:.4;cursor:default}
.cardfoot{color:var(--dim);font-size:15px;line-height:1.45}
.proposal{font:600 21px/1.35 var(--mono);letter-spacing:.01em}
.gridstep{display:grid;grid-template-columns:135px 1fr;align-items:center;gap:9px;margin-top:13px}
.gridstep>span{color:var(--dim);font-size:16px}
.gridstep code{font-size:18px}.gate{padding:16px 18px;background:#112d2b;border:1px solid #2b594e;border-radius:9px;margin-top:18px}
.gate.held{background:#312920;border-color:#6e5538}
.gate p{font-size:16px;margin-top:7px}
[hidden]{display:none!important}
@media(max-width:880px){
main{padding:18px}.split{grid-template-columns:1fr}.rail{grid-template-columns:102px repeat(12,1fr);gap:3px}nav button{font-size:15px;padding:10px}.brand .kicker{display:none}.track,.tick{font-size:13px}.kicker,.tag{font-size:12px}.mainpanel,.box{padding:16px}
}
@media(max-width:660px){
body{font-size:16px}main{padding:14px}.brand{font-size:20px;gap:7px}header{gap:0}.brand svg{width:34px}.brand+.pills .tag{display:none}
.row,footer{flex-wrap:wrap;align-items:flex-start}.controls{width:100%;justify-content:space-between}.rail{grid-template-columns:repeat(12,minmax(0,1fr));margin-top:10px}.track{grid-column:1/-1;margin:6px 0 2px}.rail>.id:first-child{display:none}.id{font-size:12px}.tick{font-size:11px;padding:10px 0}.bracket{grid-column:1/-1;font-size:13px}
nav{display:grid;grid-template-columns:1fr 1fr;gap:6px}nav button{gap:7px;font-size:14px}.tag{white-space:normal}
.legend{gap:7px}.legend span{white-space:normal}.metrics{flex-wrap:wrap;gap:10px}.metrics>div{min-width:90px}
.gridstep{grid-template-columns:100px 1fr}.gridstep code{font-size:15px;overflow-wrap:anywhere}pre{font-size:13px}
table{font-size:14px}h2{font-size:20px}.meta{font-size:13px;overflow-wrap:anywhere}.kicker{overflow-wrap:anywhere}
}
</style>
<main>
<header>
  <div class="brand">
    <svg viewBox="0 0 54 30" fill="none" aria-hidden="true"><path d="M1 15H10L15 3L21 27L26 15H28M38 15H43L47 8L51 15H54" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="M30 15H36" stroke="#ffc277" stroke-width="3" stroke-dasharray="2 2"/></svg>
    Power Gap <span class="kicker">/ &nbsp;Battery log inspector</span>
  </div>
  <div class="pills"><span class="tag">OFFLINE REPLAY</span><span class="kicker">DEMO / JAWAD</span></div>
</header>
<nav aria-label="Experiment stages">
  <button><span class="num">01</span>Device trace</button>
  <button><span class="num">02</span>SkillHub audit</button>
  <button><span class="num">03</span>Raw answers</button>
  <button><span class="num">04</span>Decision gate</button>
</nav>
<div id="stage" aria-live="polite"></div>
<footer>
  <div class="meta">Windows · Lenovo 20N20035AD · i7-8565U · 8 GB<br>Spark-X2.6-1.7B · Q4_K_M · llama.cpp b13435 · CPU</div>
  <div class="controls"><button id="back" class="navEnd">← Back</button><button id="next" class="primary navEnd">Next →</button></div>
</footer>
</main>
<script type="application/json" id="dataset">${payload}</script>
<script>
const {report,original,replay,raw,checked} = JSON.parse(document.getElementById('dataset').textContent);
const gap = report.spark_input;
const escapeText = v => String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const fmt = n => n.toLocaleString('en-US');
const sec = ms => (ms/1000).toFixed(3);
const labels = ['Device trace','SkillHub audit','Raw answers','Decision gate'];
const tabs = [...document.querySelectorAll('nav button')];
const el = id => document.getElementById(id);
const sampleId = n => String(n).padStart(2,'0');
const head = (title,subtitle) => '<h1>'+title+'</h1><p>'+subtitle+'</p>';
const code = text => '<pre>'+escapeText(text)+'</pre>';
const prompt = run => '<details><summary>Inspect exact model prompt</summary>'+code(run.prompt)+'</details>';
const ends = gap.from_sample+' → '+gap.to_sample;
let stage = 0, selected = 3;
function trace() {
  let html = head('Did the power cut out?', 'Windows sampled the battery once per second. We removed readings 4–8 from a copy to see what a technician could still infer.');
  html += '<section class="mainpanel" style="margin-top:18px"><div class="row"><h2>External power at each sample</h2><span class="tag">Windows WMI · BatteryStatus</span></div>';
  html += '<div class="rail"><div class="id">SAMPLE ID</div>';
  for(const r of original) html += '<div class="id '+(r.sample===selected?'active':'')+'">'+sampleId(r.sample)+'</div>';
  for (const [name,rows] of [['Recording',original],['Replay',replay]]) {
    html += '<div class="track">'+name+' &nbsp; <span class="dim">'+rows.length+'</span></div>';
    for(const r of original) {
      const hit=rows.find(y=>r.sample===y.sample);
      html += '<button class="tick '+(hit?'':'skipped ')+(r.sample===selected?' selected':'')+'" data-sample="'+r.sample+'" aria-pressed="'+(r.sample===selected)+'" aria-label="'+name+' sample '+r.sample+(hit?' AC on':' removed')+'">'+(hit?'ON':'×')+'</button>';
    }
  }
  html += '<div class="bracket">'+sec(gap.gap_ms)+' s between reports</div></div>';
  html += '<div class="legend"><span class="accent">ON &nbsp; AC detected</span><span class="caution">× &nbsp; Omitted in replay</span><span>Select a sample to inspect its original reading.</span></div></section>';
  const r=original.find(row=>row.sample===selected);
  const retained = replay.some(x=>x.sample===selected);
  html += '<div class="split"><section class="box"><div class="row"><span class="kicker">Original sample '+sampleId(selected)+'</span><span class="tag '+(retained?'':'caution')+'">'+(retained?'Also in replay':'Omitted from replay')+'</span></div>';
  html += '<div class="metrics"><div><div class="number">'+fmt(r.elapsedMs)+'<small> ms</small></div><div class="label">Elapsed</div></div><div><div class="number">'+fmt(r.capacity)+'</div><div class="label">Capacity¹</div></div><div><div class="number accent">'+(r.online?'ON':'OFF')+'</div><div class="label">AC power</div></div></div>';
  html += '<p class="cardfoot">¹ Raw WMI value. Charge and discharge rates both read zero.</p></section>';
  html += '<section class="box"><div class="kicker caution">Known intervention</div><h2>Five readings were withheld.</h2><p>The replay shows AC power at both ends. Its missing interval leaves the power state between those observations unknown.</p></section></div>';
  return html;
}
function audit(){
  const row = (s,a,b) => '<tr><td>'+s+'</td><td>'+a+'</td><td>'+b+'</td></tr>';
  const fields = fn=>[report.recording,report.replay].map(fn);
  const span = rows=>Math.max(...rows.slice(1).map((x,i)=>x.elapsedMs-rows[i].elapsedMs));
  let html=head('An empty cell count misses the gap.', 'The SkillHub review checks the structure of each file. A separate timing check catches entire rows that disappeared.');
  html+='<section class="mainpanel" style="margin-top:18px"><div class="row"><h2>'+escapeText(report.skill)+'</h2><span class="tag">'+escapeText(report.version)+'</span></div><p class="label">SkillHub · OpenAI Codex · Python and pandas · Saved audit report</p></section>';
  html+='<div class="split"><section class="box"><div class="kicker">01 / Validate both inputs</div><table><thead><tr><th>Check</th><th>Recording</th><th>Replay</th></tr></thead><tbody>';
  html+=row('Rows × fields',...fields(x=>x.shape.join(' × ')))+row('Null cells',...fields(x=>Object.values(x.null_counts).reduce((a,b)=>a+b,0)))+row('Unique IDs',...fields(x=>x.unique_sample_ids?'Yes':'No'))+row('Longest interval',...[original,replay].map(x=>fmt(span(x))+' ms'))+row('Gaps over '+fmt(report.threshold_ms)+' ms',report.baseline_gaps.length,report.replay_gaps.length);
  html+='</tbody></table><p class="cardfoot">Both input hashes match the audit. Every surviving row matches its original reading.</p></section>';
  html+='<section class="box"><div class="kicker caution">02 / Inspect the flagged interval</div><div class="number hero caution" style="margin-top:12px">'+sec(gap.gap_ms)+' s</div>';
  html+='<p>Sample 3 at <b>'+fmt(gap.from_elapsed_ms)+' ms</b> to sample 9 at <b>'+fmt(gap.to_elapsed_ms)+' ms</b>.</p><div class="rule"><h3>Missing from the replay</h3><p class="proposal caution">'+gap.missing_samples.map(sampleId).join(' &nbsp; ')+'</p></div>';
  html+='<p class="side">For a fair comparison, both Spark runs use the same window of seven expected readings, from sample 3 through 9.</p></section></div>';
  return html;
}
function answers() {
  let html=head('What did Spark actually say?', 'Two local CPU runs received the same question. Open each prompt to see the exact rows provided to the model.');
  html+='<div class="split" style="margin-top:18px">';
  raw.forEach((item,i)=>{
    html+='<section class="box"><div class="row"><span class="kicker">'+(i?'Intact control · 7 rows':'Gap replay · 2 rows')+'</span><span class="tag">'+sec(item.wallMs)+' s</span></div>';
    html+='<h2>Raw Spark output</h2>'+code(item.answer);
    html+='<p class="side">'+(i?'The model claims continuous AC. Seven positive readings still leave the moments between them unobserved.':'The model adds IDs 1 and 2. Both exist in the replay, outside the requested comparison window.')+'</p>';
    html+=prompt(item)+'</section>';
  });
  return html+'</div><p class="cardfoot" style="margin-top:12px">Saved model text is shown verbatim. Times include process startup and generation. The next check asks for one action label.</p>';
}
function decision() {
  let html=head('Same answer. Only one passes.', 'Spark received the audited counts and chose a next step. The rule accepts its exact label only when it agrees with the readings.');
  html+='<div class="split" style="margin-top:18px">';
  checked.forEach((item,i)=>{
    const rows=(i?original:replay).filter(x=>x.sample>=3 && x.sample<=9);
    const missing = 7-rows.length;
    const expected=missing?'CHECK_LOGGER':'KEEP_SAMPLING';
    const allow=item.answer===expected;
    html+='<section class="box"><div class="row"><span class="kicker">'+(i?'Intact control':'Gap replay')+'</span><span class="tag">'+sec(item.wallMs)+' s</span></div>';
    html+='<div class="gridstep"><span>Rows present</span><code>'+rows.length+' / 7</code><span>Missing IDs</span><code>'+(missing?gap.missing_samples.join(', '):'None')+'</code><span>Spark chose</span><code>'+escapeText(item.answer)+'</code><span>Expected</span><code>'+expected+'</code></div>';
    html+='<div class="gate '+(allow?'':'held')+'"><div class="proposal '+(allow?'accent':'caution')+'">'+(allow?'PASS · '+expected:'HOLD · False alarm')+'</div><p>'+(allow?'Investigate missing reports. The replay leaves power between samples unknown.':'All seven readings are present. Block the alert and leave the decision to a technician.')+'</p></div>';
    html+=prompt(item)+'</section>';
  });
  return html+'</div><section class="mainpanel" style="margin-top:15px"><h3>Technician handover</h3><p class="label">Neither run establishes a power failure. No repair is triggered. These two cases illustrate a failure mode and do not measure general accuracy.</p></section>';
}
function render() {
  tabs.forEach((b,i)=>{if(i===stage)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')});
  el('stage').innerHTML=[trace,audit,answers,decision][stage]();
  el('back').disabled=stage===0;
  el('next').textContent=stage===3?'Start again ↻':labels[stage+1]+' →';
}
function to(i){stage=i;render();window.scrollTo(0,0);}
tabs.forEach((b,i)=>b.onclick=()=>to(i));
el('next').onclick=()=>to((stage+1)%4);
el('back').onclick=()=>to(Math.max(0,stage-1));
el('stage').onclick=e=>{
  const b=e.target.closest('[data-sample]');
  if(!b)return;
  const index=[...document.querySelectorAll('.tick')].indexOf(b);
  selected=Number(b.dataset.sample);render();
  document.querySelectorAll('.tick')[index].focus({preventScroll:true});
};
render();
</script>
</html>
`;
writeFileSync(here('index.html'),html);
console.log('Built Power Gap offline replay with both checked labels and both free-form answers.');
