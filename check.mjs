import fs from "node:fs";
import assert from "node:assert/strict";
import {resolve} from "node:path";
const read = name => JSON.parse(fs.readFileSync(process.argv[2] ?
  resolve(process.argv[2],name+".json") : new URL(name + ".json", import.meta.url),"utf8"));

function observations(rows) {
  const gaps = [];
  const state = r => r.online === true ? "online" : r.online === false ? "offline" : "unknown";
  for (let i=1;i<rows.length;i++) {
    const a = rows[i-1], b = rows[i];
    const ms = b.elapsedMs - a.elapsedMs;
    assert(ms > 0);
    if (ms > 2500) gaps.push({
      from: a.sample, to: b.sample, ms,
      left:state(a), right:state(b), between:"unknown"
    });
  }
  return gaps;
}
const originals = read("recording");
const replay = read("replay");
assert.equal(originals.length,12);
assert.deepEqual(replay,originals.filter(x=>x.sample<4 || x.sample>8));
assert.deepEqual(observations([{sample:1,elapsedMs:0},{sample:2,elapsedMs:2500}]),[]);
assert.equal(observations([{sample:1,elapsedMs:0},{sample:2,elapsedMs:2501}])[0].left,"unknown");
const controlled = observations(replay).find(g=>g.from===3 && g.to===9);
assert(controlled);
assert.equal(controlled.between,"unknown");
console.log(JSON.stringify({baselineGaps:observations(originals),replayGaps:observations(replay)},null,2));
