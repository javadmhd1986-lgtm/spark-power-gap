// Run once per input. No server, external model API or user credentials.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, createReadStream } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { performance } from "node:perf_hooks";
const root = fileURLToPath(new URL(".",import.meta.url));
const path = f => join(root,f);
const [bin, gguf, dest="runs"] = process.argv.slice(2);
if (!bin || !gguf) throw Error("Usage: node infer.mjs <llama-cli> <gguf> [output folder]");
const model = resolve(gguf);
const pin = createHash("sha256");
for await (const block of createReadStream(model)) pin.update(block);
assert.equal(pin.digest("hex"),"7abd9859c10924be3c583945456fa9b25d0569484876105a7b7376f7938fffb7","Unexpected model bytes");
const audit = JSON.parse(readFileSync(path("skill-review/report.json")));
for (const [file,count] of [["recording.json",12],["replay.json",7]]) {
  const raw = readFileSync(path(file));
  assert.equal(JSON.parse(raw).length,count);
  assert.equal(createHash("sha256").update(raw).digest("hex"),audit.sha256[file]);
}
const out = resolve(dest);
assert(out !== resolve(root,"evidence"),"Choose a different folder for new model runs.");
mkdirSync(out,{recursive:true});
const records = JSON.parse(readFileSync(path("recording.json")));
const replay = JSON.parse(readFileSync(path("replay.json")));
const {from_sample:left,to_sample:right}=audit.spark_input;
const control = records.filter(r=>r.sample>=left && r.sample<=right);
const focus = replay.filter(r=>r.sample>=left && r.sample<=right);
const args = ["-c","1536","-t","3","-ngl","0","-b","128","-ub","64","--seed","17","--temp","0","-n","140","--no-warmup","--reasoning","off","-st","--no-display-prompt","--color","off"];
const version = execFileSync(resolve(bin),["--version"],{encoding:"utf8",windowsHide:true}).trim();
const holdoutBytes=readFileSync(path("validation.json"));
assert.equal(createHash("sha256").update(holdoutBytes).digest("hex"),"35d773f166de2d3d2c27215c25ffcb2c3dbe8fd017cf6c901bd21a88cbcc773b");
const second = JSON.parse(holdoutBytes);
assert.deepEqual(second.map(r=>r.sample),Array.from({length:12}, (_,i)=>i+1));
assert(second.every((r,i)=>r.online===true && (i===0 ||
  (r.elapsedMs>second[i-1].elapsedMs && r.elapsedMs-second[i-1].elapsedMs<=2500))));
const challenge = second.filter(r=>![6,7,8].includes(r.sample));
for (const [id,rows] of [["replay",focus],["control",control],["checked-replay",focus],["checked-control",control],["example-control",control],["example-replay",focus],["validation-replay",challenge],["validation-control",second]]) {
  const validation=id.startsWith("validation-");
  if(process.argv.includes("--validation-only") && !validation) continue;
  const example=id.startsWith("example-") || validation;
  const checked=example || id.startsWith("checked-");
  if(process.argv.includes("--examples-only") && !example) continue;
  if(process.argv.includes("--checked-only") && !checked) continue;
  const frame = validation ? {
    left_online:rows[0].online, right_online:rows.at(-1).online,
    missing_samples:second.filter(r=>!rows.includes(r)).map(r=>r.sample)
  } : id.endsWith("replay") ? audit.spark_input : {
    from_sample:left, to_sample:right, from_elapsed_ms:control[0].elapsedMs,
    to_elapsed_ms:control.at(-1).elapsedMs, missing_samples:[],
    left_online:control[0].online, right_online:control.at(-1).online
  };
  const table = checked ? [
    "AC at both ends: "+(frame.left_online && frame.right_online?"ON":"see raw data"),
    "Expected samples: "+(validation?second.length:right-left+1), "Recorded samples: "+rows.length,
    "Missing reports: "+(frame.missing_samples.length?frame.missing_samples.join(", "):"none")
  ].join("\n") : rows.map(r=>[r.sample,r.elapsedMs,r.online?"ON":"OFF"].join(" ")).join("\n");
  const prompt = example ? [
    "Route the last laptop log for review. Answer with just the action code.",
    "Missing reports: 8, 9 => CHECK_LOGGER",
    "Missing reports: none => KEEP_SAMPLING",
    table+" =>"
  ].join("\n") : checked ? [
    "Choose the technician's next step for this laptop diagnostic. Return only the one best label.",
    "CHECK_LOGGER = investigate missing reports. KEEP_SAMPLING = complete records, keep monitoring.",
    "POWER_REPAIR = confirmed power failure. Missing information cannot prove a power failure.",
    table
  ].join("\n") : [
    "Write a technician handover for this laptop power log. Columns are sample ID, elapsed milliseconds, AC power.",
    "We expect one observation per second. Find any skipped sample IDs. Cite the first and last IDs and exact timestamps.",
    "Can we conclude AC stayed connected between observations? Distinguish a missing report from an actual outage.",
    "Use only this table. At most 65 words.",table
  ].join("\n");
  const start = performance.now();
  const stdout = execFileSync(resolve(bin),["-m",model,...args,"-p",prompt],{
    encoding:"utf8",windowsHide:true,timeout:240000,stdio:["ignore","pipe","pipe"]
  }).replaceAll("\r","");
  const ms = Math.round(performance.now()-start);
  const endMarker = prompt.split("\n").at(-1);
  const startText = stdout.lastIndexOf(endMarker);
  const end = stdout.lastIndexOf("[ Prompt:");
  if(startText<0 || end<startText)throw Error("Unexpected llama-cli output. Check pinned build.");
  const answer = stdout.slice(startText+endMarker.length,end).trim();
  const info = {id, runtime:version||stdout.match(/build\s+: (.+)/)?.[1],
    model:"XHToken/Spark-X2.6-1.7B-GGUF", revision:"547ea7e236a6021ff027eab8e393f1bc38b6de81",
    file:"Spark-X2.6-1.7B-Q4_K_M.gguf", sha256:"7abd9859c10924be3c583945456fa9b25d0569484876105a7b7376f7938fffb7",
    args,prompt,answer,wallMs:ms,speed:stdout.match(/\[ Prompt:.*\]/)?.[0]};
  writeFileSync(join(out,id+".json"),JSON.stringify(info,null,2)+"\n");
  console.log(id,ms+" ms",answer);
}
