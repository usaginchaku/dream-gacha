// node --test checks/qa_profiles.cjs
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const source = ['cast','seed','encounters','story','bonds','engine','twists']
  .map(name=>readFileSync(__dirname+'/../dist/'+name+'.js','utf8')).join('\n');
// Isolate draw randomness from the host's Math and other suites.
let seed=0x55012;
const math=Object.create(Math);
math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);
const {initial,profiles,recipe,compose,snapshot,restore,draw,validateImport} =
  new Function('Math',source+'\nreturn {initial,profiles,recipe,compose,snapshot,restore,draw,validateImport}')(math);

const work='薄明列車', series='春の部', char='rail', world='canon', stage='platform';
function sample(){
  const s=initial();
  s.cast.unshift({name:'車掌',id:char,work,series,tags:[]});
  s.draft.character=char;
  s.stages.push({title:'駅',id:stage,worldMode:world,body:'無人駅'});
  s.stage=stage;
  s.hero='旅人';
  s.byWork={[work]:'港町の出身'};
  return s;
}
const persona=(name,scope)=>({
  id:name,name,mode:'standalone',body:name+'の資料',auto:!!scope,
  work:'',series:'',char:'',world:'',stage:'',...scope
});
const linked=(scope)=>({id:'筆',name:'筆',persona:'紐付け',auto:!!scope,...scope});
const matrix=[
  ['M01',[],null,'共通・作品別'],
  ['M02',[null],null,'標準'],
  ['M03',[{work}],null,'甲'],
  ['M04',[{world},{char}],null,'甲'],
  ['M05',[{char},{work,world}],null,'乙'],
  ['M06',[{char},{work,world},{work,series}],null,'甲'],
  ['M07',[{work,world,stage},{work,series}],null,'乙'],
  ['M08',[{work,series},{work,series,stage},{work,series,world}],null,'乙'],
  ['M09',[{char},{work,series:'夏の部'},{world,stage}],null,'丙'],
  ['M10',[{char},{work,world}],{stage},'甲'],
  ['M11',[{char}],{char},'紐付け'],
  ['M12',[{work,series}],{char},'紐付け'],
  ['M13',[{work,world}],{work,stage},'紐付け'],
  ['M14',[{char,world:'other'},{work,series,stage:'other'}],{work:'other'},'標準'],
  ['M15',[{work,series},{work,series}],null,'甲'],
  ['M16',[{char},{work,world}],{work:'other'},'乙','once'],
  ['M17',[{char}],{char},'今回','personal'],
  ['M18',[{char},{work,world}],{work:'other'},'紐付け','choice'],
  ['M19',[{work},{world,stage}],{world},'甲'],
  ['M20',[{work,series,world},{work,series,stage,world}],{work,series,stage},'乙'],
];
for(const [id,list,preset,expected,kind] of matrix){
  test(id+' 夢主の競合 → '+expected,()=>{
    const s=sample();
    if(list.length){
      s.defaultPersona='標準';
      s.personas=[persona('標準'),...list.map((scope,i)=>persona('甲乙丙'[i],scope)),persona('紐付け')];
    }
    if(preset)s.presets=[linked(preset)];
    if(kind==='once'){
      // A selected preset without a persona must not switch the ranking method.
      s.presets[0].persona='';
      s.presets[0].voice='映画的';
    }
    if(kind)s.draft.preset='筆';
    if(kind==='personal')s.draft.personal={label:'今回',common:'今回の資料',work:''};
    validateImport(structuredClone(s));
    const p=profiles(s);
    assert.equal(p.label,expected);
    const common=list.length?expected+'の資料':'旅人';
    assert.equal(p.common,common);
    assert.equal(p.work,list.length?'':'港町の出身');
    const output=compose(s);
    assert.equal(output.split(common).length,2);
    for(const other of s.personas.filter(x=>x.name!==expected))assert.ok(!output.includes(other.body));
    assert.equal(output.includes(s.byWork[work]),list.length===0);
  });
}
test('M21 履歴の内容が現在と違うとき、夢主と文章設定の解除時点は異なる',()=>{
  const s=sample();
  s.format.voice='会話中心';
  const old=snapshot(s);
  s.personas=[persona('紐付け')];
  s.presets=[{...linked({work}),voice:'映画的'}];
  s.draft.personal={common:'別人',work:'',label:'今回'};
  restore(s,old);
  assert.deepEqual(profiles(s),old.profile);
  assert.equal(recipe(s).voice,'会話中心');
  s.locks.character=true;
  for(const d of [...draw(s),...draw(s,null,3)]){
    assert.deepEqual(profiles(s,d),old.profile);
    assert.equal(recipe(s,d).voice,'映画的');
  }
  s.locks.character=false;
  const [next]=draw(s,'character');
  assert.notEqual(next.character,char);
  assert.equal(next.personal,undefined);
  assert.equal(next.recipe,undefined);
});
test('M22 履歴が同内容なら連動。本棚に相当する個別指定済みの記録は固定',()=>{
  const s=sample(),history=snapshot(s),book=structuredClone(history);
  book.draft.personal=structuredClone(book.profile);
  restore(s,history);
  s.hero='新版';
  assert.equal(profiles(s).common,'新版');
  restore(s,book);
  assert.equal(profiles(s).common,'旅人');
  s.hero='再編集';
  assert.equal(profiles(s).common,'旅人');
});
