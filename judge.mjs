// Independently check the saved recommendations against observed intervals.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {resolve,join} from "node:path";
import {fileURLToPath} from "node:url";
const root=fileURLToPath(new URL(".",import.meta.url));
const bytes=f=>readFileSync(join(root,f));
const report=JSON.parse(bytes("skill-review/report.json"));
function capture(file,expected) {
  const data=bytes(file);
  assert.equal(createHash("sha256").update(data).digest("hex"),expected,file);
  return JSON.parse(data);
}

export function inspect(rows,lo,hi,answer) {
  assert(Number.isSafeInteger(lo) && Number.isSafeInteger(hi) && hi>lo && hi-lo<10000);
  assert(rows.length>=2 && rows[0].sample===lo && rows.at(-1).sample===hi);
  const missing=[], gaps=[];
  rows.forEach(({sample,elapsedMs,online},i)=>{
    assert(Number.isSafeInteger(sample) && typeof online==="boolean");
    assert(Number.isSafeInteger(elapsedMs) && elapsedMs>=0);
    if(!i) return;
    const prev=rows[i-1];
    assert(prev.sample<sample && prev.elapsedMs<elapsedMs);
    for(let n=prev.sample+1;n<sample;n++) missing.push(n);
    if(elapsedMs-prev.elapsedMs>2500) gaps.push([prev.sample,sample,elapsedMs-prev.elapsedMs]);
  });
  const expected=missing.length||gaps.length?"CHECK_LOGGER":"KEEP_SAMPLING";
  const pass=rows.every(r=>r.online) && answer===expected;
  return {missing,gaps,between:"unknown",expected,answer,review:pass?"PASS":"HOLD"};
}

export function evaluate(folder=join(root,"evidence")) {
  const first=capture("recording.json",report.sha256["recording.json"]);
  const replay=capture("replay.json",report.sha256["replay.json"]);
  const second=capture("validation.json","35d773f166de2d3d2c27215c25ffcb2c3dbe8fd017cf6c901bd21a88cbcc773b");
  assert.deepEqual(replay,first.filter(r=>r.sample<4||r.sample>8));
  const result=[];
  for(const variant of ["checked","example","validation"]) {
    const extra=variant==="validation";
    for(const kind of ["replay","control"]) {
      const id=variant+"-"+kind;
      const rows=extra ? second.filter(r=>kind==="control" || r.sample<6 || r.sample>8) :
        (kind==="control"?first:replay).filter(r=>r.sample>=3 && r.sample<=9);
      const [lo,hi]=extra?[1,12]:[3,9];
      const evidence=JSON.parse(readFileSync(join(folder,id+".json")));
      assert.equal(evidence.id,id);
      assert.equal(evidence.sha256,"7abd9859c10924be3c583945456fa9b25d0569484876105a7b7376f7938fffb7");
      const checked=inspect(rows,lo,hi,evidence.answer);
      const lines=["AC at both ends: ON","Expected samples: "+(hi-lo+1),
        "Recorded samples: "+rows.length, "Missing reports: "+(checked.missing.join(", ")||"none")];
      assert(evidence.prompt.endsWith(lines.join("\n")+(variant==="checked"?"":" =>")),id);
      result.push({id,...checked});
    }
  }
  return result;
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url))
  console.log(JSON.stringify(evaluate(process.argv[2]),null,2));
