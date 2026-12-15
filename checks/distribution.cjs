// Reproducible smoke test. Counts only the contradictions defined by clashes().
const {readFileSync}=require("node:fs");
const assert=require("node:assert/strict");
const src=["cast","seed","encounters","story","bonds","engine","twists"].map(x=>readFileSync(__dirname+"/../dist/"+x+".js","utf8")).join("\n");
let state=20261214;
const rng=Object.create(Math);
rng.random=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
const {initial,draw,clashes,openIdeas,scale,keys,bondParts,bondConflict}=new Function("Math",src+"\nreturn {initial,draw,clashes,openIdeas,scale,keys,bondParts,bondConflict}")(rng);
const s=initial(),seen=new Set(),counts={draws:0,free:0,repeats:0,clashes:0,quiet:0,quietWithCrisis:0};
for(let i=0;i<1000;i++){
  const group=draw(s,null,3);
  assert.equal(group.length,3);
  for(const d of group){
    counts.draws++;
    assert.ok(s.pools.relationship.includes(d.relationship),d.relationship);
    const parts=bondParts(d.relationship);assert.ok(parts&&!bondConflict(parts),d.relationship);
    if(Object.hasOwn(openIdeas,d.extra))counts.free++;
    if(clashes(d))counts.clashes++;
    if(scale(d.situation)===1){
      counts.quiet++;
      if(scale(d.extra)===3)counts.quietWithCrisis++;
    }
    const key=JSON.stringify(keys.map(k=>d[k]));
    if(seen.has(key))counts.repeats++;
    seen.add(key);
  }
  s.history.unshift({draft:s.draft});s.history.length=Math.min(5,s.history.length);s.draft=group[0];
}
console.log(counts);
assert.ok(counts.free/counts.draws>=.15&&counts.free/counts.draws<=.25);
assert.equal(counts.clashes,0);
