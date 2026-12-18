import test from "node:test";
import assert from "node:assert/strict";
import {inspect,evaluate} from "./judge.mjs";
const row=(sample,elapsedMs,online=true)=>({sample,elapsedMs,online});
const a=row(3,2037), b=row(9,8053);
const good=[a,row(4,3037)];
test("Clock and sequence both see the inserted gap",()=>{
  const g=inspect([a,b],3,9,"CHECK_LOGGER");
  assert.deepEqual(g.missing,[4,5,6,7,8]);
  assert.deepEqual(g.gaps,[[3,9,6016]]);
  assert.equal(g.review,"PASS");
  assert.equal(g.between,"unknown");
});
test("Reject guesses, extra words and invented repairs",()=>{
  for(const value of ["CHECK_LOGGER","KEEP_SAMPLING extra","POWER_REPAIR",undefined,"",{}])
    assert.equal(inspect(good,3,4,value).review,"HOLD");
});
test("Strict time threshold",()=>{
  for(const delay of [2499,2500,2501])
    assert.equal(inspect([a,row(4,2037+delay)],3,4,"KEEP_SAMPLING").review,delay>2500?"HOLD":"PASS");
});
test("Ill-formed or absent observations cannot be cleared",()=>{
  for(const end of [row(4,2037),row(4,2020),row(4,3100,null),row(4,3100,1),row(3,3500),row(5,3100)])
    assert.throws(()=>inspect([a,end],3,4,"KEEP_SAMPLING"));
  assert.equal(inspect([a,row(4,3037,false)],3,4,"KEEP_SAMPLING").review,"HOLD");
});
test("The recorded first control trips the alarm, then the example pair clears",()=>{
  const rows=evaluate();
  assert.deepEqual(rows.slice(0,4).map(r=>r.review),["PASS","HOLD","PASS","PASS"]);
  assert.deepEqual(rows[4].gaps,[[5,9,3986]]);
  assert.deepEqual(rows[4].missing,[6,7,8]);
  assert.deepEqual(rows[5].gaps,[]);
  assert.deepEqual(rows.slice(4).map(r=>r.review),["PASS","HOLD"]);
});
