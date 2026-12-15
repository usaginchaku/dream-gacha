// Run with Node >= 22. Use --csv to write per-option results to stdout.
// Observers do not replace any of the app's random draws.
"use strict";
const {readFileSync}=require("node:fs");
const assert=require("node:assert/strict");
const source=["cast","seed","encounters","story","bonds","engine","twists"]
  .map(k=>readFileSync(__dirname+"/../dist/"+k+".js","utf8")).join("\n");
const seed=20261217;
let state=seed;
const rng=Object.create(Math);
rng.random=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
const api=new Function("Math",source+`
  return {initial,draw,clashes,openIdeas,keys,fields,bondParts,bondConflict,category,labels,snapshot,
    fitsScene,sceneWeight,compose,friendship,scale,candidates,
    observe(fn){
      const original=weighted;
      weighted=(list,weight)=>{
        const weights=list.map(weight);
        const pick=original(list,(_,i)=>weights[i]);
        fn(list,weights,pick);
        return pick;
      };
      return ()=>{weighted=original};
    }
  };`)(rng);
const {initial,draw,clashes,openIdeas,keys,fields,bondParts,bondConflict,category,labels,snapshot,
  fitsScene,scale}=api;
const free=x=>Object.hasOwn(openIdeas,x);
function advance(s,d){
  s.history.unshift(snapshot(s));
  if(s.history.length>50)s.history.pop();
  s.draft=d;
}
const table=[["形式","種類","ID・分類","候補","作品内の抽選対象人数","実測回数","条件付き期待回数","偏差（標準化）","前半実測","後半実測"]];
function run(count,n){
  const s=initial(),cast=new Map(s.cast.map(c=>[c.id,c]));
  const active=s.cast.filter(c=>!c.archived), all=new Set();
  const stats={draws:n*count,free:0,repeats:0,fieldRepeats:0,previousRepeats:0,
    near:0,quiet:0,quietCrisis:0,repeatPair:0,repeatScene:0,
    conflictWords:0,confession:0,drinking:0,blocks:[],categories:{}};
  const pairs=new Set();
  const book={}, cats={}, works={}, mode=count===1?"通常":"3連";
  const cell=()=>({e:0,v:0,hits:[0,0]});
  const add=(entry,p)=>{entry.e+=p;entry.v+=p*(1-p)};
  for(const c of s.cast){
    works[c.work]??={...cell(),count:0};
    if(!c.archived)works[c.work].count++;
  }
  for(const k of keys){
    const options=k==="character"?[...cast.keys()]:s.pools[k];
    assert.equal(new Set(options).size,options.length);
    book[k]=new Map(options.map(x=>[x,cell()]));
    if(k!=="character"){
      cats[k]=Object.fromEntries(options.map(x=>[category(k,x),cell()]));
      for(const [x,entry] of book[k])entry.cat=category(k,x);
    }
  }
  let group, index;
  const finish=api.observe((list,weights,pick)=>{
    const k=keys[index++%keys.length];
    const sum=weights.reduce((a,b)=>a+b,0);
    const byGroup=new Map();
    for(let i=0;i<list.length;i++){
      const x=list[i],item=book[k].get(x),p=weights[i]/sum;
      add(item,p);
      const bucket=k==="character"?works[cast.get(x).work]:cats[k][item.cat];
      byGroup.set(bucket,(byGroup.get(bucket)||0)+p);
    }
    for(const [bucket,p] of byGroup)add(bucket,p);
    if(k==="character"){
      // Separate model for the default, unrestricted cast pool.
      const expected=active.filter(c=>c.id!==s.draft.character&&!group.includes(c.id));
      assert.deepEqual(list,expected.map(c=>c.id));
      const recent=new Set(s.history.slice(0,5).map(h=>h.draft.character));
      assert.deepEqual(weights,list.map(x=>recent.has(x) ? .18 : 1));
      group.push(pick);
    }
  });
  for(let i=0;i<n;i++){
    if(i%(n/5)===0)stats.blocks.push({free:0,cast:new Set(),scenes:new Set()});
    const half=+(i>=n/2), block=stats.blocks.at(-1);
    index=0;group=[];
    const picks=draw(s,null,count);
    assert.equal(picks.length,count);
    assert.equal(index,count*keys.length);
    assert.deepEqual(picks.map(d=>d.character),group);
    for(const k of keys)stats.fieldRepeats+=count-new Set(picks.map(d=>d[k])).size;
    for(const d of picks){
      const c=cast.get(d.character);
      assert.ok(!c.archived&&fitsScene(s,d.situation,c)&&!clashes(d));
      assert.ok(bondParts(d.relationship)&&!bondConflict(bondParts(d.relationship)));
      assert.doesNotMatch(fields.map(k=>d[k]).join(" "),/成人同士|前戯|欲情|ディープキス|押し倒/);
      for(const k of keys){
        const row=book[k].get(d[k]);
        row.hits[half]++;
        if(k==="character")works[c.work].hits[half]++;
        else cats[k][row.cat].hits[half]++;
        if(s.draft[k]===d[k])stats.previousRepeats++;
      }
      if(free(d.extra)){stats.free++;block.free++}
      block.cast.add(d.character); block.scenes.add(d.situation);
      if(s.history.slice(0,5).some(h=>h.draft.character===d.character))stats.near++;
      const pair=JSON.stringify([d.relationship,d.situation]);
      if(pairs.has(pair))stats.repeatPair++;
      pairs.add(pair);
      if(s.history.slice(0,5).some(h=>h.draft.situation===d.situation))stats.repeatScene++;
      if(d.situation.includes("本気の「好き」")&&d.extra==="どちらも好きとは言わない")stats.conflictWords++;
      if(d.situation.includes("夢主が告白しよう")&&/キャラ側の片想い|二人とも恋心に無自覚|キャラだけ恋心/.test(d.relationship))stats.confession++;
      if(/酔って|ほろ酔い|酔った夢主/.test(d.situation))stats.drinking++;
      if(scale(d.situation)===1){
        stats.quiet++;
        if(scale(d.extra)===3)stats.quietCrisis++;
      }
      const key=JSON.stringify(keys.map(k=>d[k]));
      if(all.has(key))stats.repeats++;
      all.add(key);
    }
    advance(s,picks[0]);
  }
  finish();
  assert.equal(stats.fieldRepeats,0);
  assert.equal(stats.previousRepeats,0);
  assert.ok(Math.abs(stats.free/stats.draws-.20)<.03);
  stats.blocks=stats.blocks.map(b=>({free:b.free,cast:b.cast.size,scenes:b.scenes.size}));
  function record(k,id,name,r){
    const hits=r.hits[0]+r.hits[1];
    const z=r.v>0?(hits-r.e)/Math.sqrt(r.v):0;
    table.push([mode,k,id,name,r.count??"",hits,r.e.toFixed(3),z.toFixed(3),...r.hits]);
    const t=stats.categories[k]??={seen:0,expected:0,maxZ:0};
    if(hits)t.seen++;
    if(r.e)t.expected++;
    if(r.e>=5)t.maxZ=Math.max(t.maxZ,+Math.abs(z).toFixed(3));
    if(!r.e)assert.equal(hits,0);
    if(r.e>=5)assert.ok(Math.abs(z)<6,name);
  }
  for(const [name,r] of Object.entries(works))record("作品","",name,r);
  for(const k of keys){
    for(const [x,r] of book[k])record(labels[k],r.cat??x,k==="character"?cast.get(x).name:x,r);
    if(cats[k])for(const [name,r] of Object.entries(cats[k]))record(labels[k]+"分類","",name,r);
  }
  console.error({seed,mode,...stats});
}
if(!process.argv.includes("--controls")){
  run(1,12000);
  run(3,1000);
}
if(process.argv.includes("--csv")&&table.length>1){
  const quote=x=>'"'+String(x).replaceAll('"','""')+'"';
  console.log(table.map(row=>row.map(quote).join(",")).join("\n"));
}

// Restart from the same state for every comparison. No draft adoption
// in the two-option trials: otherwise a previous pick would be excluded.
function controls(){
  function compare(k,s,first,second,n=4000){
    state=seed;
    let hits=0;
    const seen=new Set();
    for(let i=0;i<n;i++){
      const [d]=draw(s,k);
      seen.add(d[k]);
      if(d[k]===first)hits++;
    }
    assert.deepEqual(seen,new Set([first,second]));
    return hits;
  }
  const pairs={
    character:["jojo-bucciarati","jojo-fugo","jojo-mista"],
    relationship:["同僚・仕事仲間","上司と部下","幼なじみ"],
    situation:["夢主がうたた寝してしまう","キャラがうたた寝しているところを見つける","何も聞かず隣にいてほしい夜"],
    mood:["初々しくぎこちない","不器用な優しさが目立つ","映画のワンシーンのよう"],
    extra:["最後は余韻を残して終わる","最後に次の約束を匂わせる","見上げる・見下ろす視線を印象的に使う"]
  };
  for(const [k,pair] of Object.entries(pairs)){
    const [first,second,rest]=pair;
    const s=initial();
    if(k==="character"){
      s.cast=s.cast.filter(c=>pair.includes(c.id)||c.id===s.draft.character);
      s.cast.find(c=>c.id===rest).archived=true;
    }else{
      assert.ok(pair.every(x=>s.pools[k].includes(x)));
      s.pools[k]=pair;
      s.prefs[k]={[rest]:"rest"};
    }
    assert.deepEqual(api.candidates(s,k).filter(x=>x!==s.draft[k]).sort(),[first,second].sort());
    const plain=compare(k,s,first,second);
    if(k==="character")s.cast.find(c=>c.id===first).favorite=true;
    else s.prefs[k][first]="fav";
    const fav=compare(k,s,first,second);
    console.error(k,{plain,fav});
    assert.ok(Math.abs(plain-2000)<150&&Math.abs(fav-3000)<150);
    if(k==="relationship"){
      s.draft.relationship="知り合って数か月";s.draft.bondPins=["time"];
      console.error("診断・部分固定時の★",compare(k,s,"知り合って数か月。"+first,"知り合って数か月。"+second));
    }
  }
  state=seed;
  const s=initial(),valid=new Set(["jojo-fugo","seed-0001","seed-0016"]);
  for(const c of s.cast)c.favorite=valid.has(c.id)||["jojo-bucciarati","seed-0005","jojo-caesar","jojo-mista"].includes(c.id);
  s.cast.find(c=>c.id==="jojo-bucciarati").archived=true;
  Object.assign(s.filter,{work:"ジョジョの奇妙な冒険",series:"5部",min:"175",max:"185",favorites:true,tag:"冷静"});
  s.filter.categories={relationship:"仕事系",situation:"仕事",mood:"コミカル・軽快",extra:"結末・余韻"};
  s.prefs.relationship={"同僚・仕事仲間":"rest"};
  const seen=new Set();
  for(let i=0;i<600;i++){
    const [d]=draw(s);
    assert.ok(valid.has(d.character));
    assert.notEqual(d.relationship,"同僚・仕事仲間");
    for(const k of fields)assert.equal(category(k,d[k]),s.filter.categories[k]);
    assert.ok(!clashes(d));
    seen.add(d.character);advance(s,d);
  }
  assert.deepEqual(seen,valid);
  s.filter.min="300";
  assert.throws(()=>draw(s),/キャラクターの候補/);
  s.locks=Object.fromEntries(keys.map(k=>[k,true]));
  assert.throws(()=>draw(s),/固定を解除/);
  const stages=initial();
  for(const stage of stages.stages){
    stages.stage=stage.id;stages.world=stage.worldMode;
    const picks=draw(stages,null,3);
    assert.equal(picks.length,3);
    for(const d of picks){
      assert.ok(fitsScene(stages,d.situation,stages.cast.find(c=>c.id===d.character)));
      assert.ok(!clashes(d));
    }
  }
  stages.stage="builtin-stage-taisho-romance";stages.world="unrestricted";
  stages.pools.situation=["ビデオ通話","手紙"];
  assert.equal(draw(stages,"situation")[0].situation,"手紙");
  stages.stages.find(t=>t.id===stages.stage).body="架空の町";
  assert.deepEqual(api.candidates(stages,"situation"),stages.pools.situation);
  const bean="節分の豆まきで、子どもみたいにはしゃぐ";
  assert.equal(api.sceneWeight(bean,"","","jp"),2);
  assert.equal(api.sceneWeight(bean,"","","it"),.12);
  const age=initial();
  for(const k of ["relationship","extra"]){
    age.format.age="原作年齢";
    assert.equal(api.candidates(age,k).length,k==="relationship"?125:193);
    age.format.age="全員成人AU";
    assert.deepEqual(api.candidates(age,k),age.pools[k]);
  }
  const rel=initial();
  for(const [key,x] of [["love","夢主側の片想い"],["love","キャラ側の片想い"],["love",api.friendship],["aware","夢主だけ恋心を自覚済み"],["time","初対面"]]){
    rel.draft.relationship=x;rel.draft.bondPins=[key];
    for(let i=0;i<40;i++){
      const g=draw(rel,null,3);
      assert.equal(g.length,3);
      for(const d of g){
        const p=bondParts(d.relationship);
        assert.equal(p[key],x);
        assert.ok(Object.keys(p).length<=2&&!bondConflict(p)&&!clashes(d));
        const cat=category("situation",d.situation);
        if(x==="キャラ側の片想い")assert.notEqual(cat,"夢主からの好意");
        if(x==="夢主側の片想い")assert.notEqual(cat,"キャラからの好意");
        if(x===api.friendship)assert.doesNotMatch(d.situation+d.extra,/キス|初デート|告白しよう/);
      }
      advance(rel,g[0]);
    }
  }
  for(const p of [{love:"まだ恋心はない",aware:"夢主だけ恋心を自覚済み"},
    {love:"夢主側の片想い",aware:"キャラだけ恋心を自覚済み"},
    {love:"両片想い",aware:"二人とも恋心に無自覚"}])assert.ok(bondConflict(p));
  // Diagnostics for limitations of the current compatibility rules.
  // Print observations, never assert that a known defect must persist.
  const dialogue=initial();
  dialogue.pools.situation=dialogue.pools.situation.filter(x=>x.includes("本気の「好き」"));
  dialogue.pools.extra=["どちらも好きとは言わない"];
  try{
    dialogue.draft=draw(dialogue)[0];
    const t=api.compose(dialogue);
    console.error("診断・好きと言う／言わないの同時出力",t.includes("本気の「好き」")&&t.includes("どちらも好きとは言わない"));
  }catch(err){assert.match(err.message,/候補/);console.error(err.message)}
  const limited=initial();
  limited.pools.mood=["触れそうで触れない","甘い"];
  limited.pools.extra=["抱きしめる場面を入れる"];
  limited.locks={character:true,relationship:true,situation:true};
  let failures=0;
  for(let i=0;i<500;i++){
    try{draw(limited)}
    catch(err){assert.match(err.message,/追加条件に合う候補/);failures++}
  }
  console.error("診断・2種類の雰囲気と1種類の追加条件で不成立",failures);
  console.error("controls done");
}
controls();
