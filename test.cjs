const {readFileSync} = require('node:fs');
const assert = require('node:assert/strict');
const {test} = require('node:test');
const source = ['cast','seed','engine','twists'].map(file => readFileSync(__dirname+'/dist/'+file+'.js','utf8')).join('\n');
const {initial,updateOpening,validate,validateImport,draw,compose,findChar,candidates,snapshot,restore,suggestions,migrate} =
  new Function(source+'\nreturn {initial,updateOpening,validate,validateImport,draw,compose,findChar,candidates,snapshot,restore,suggestions,migrate}')();
test('キャラ・舞台・候補',()=>{
  const s=validate(initial());
  assert.equal(new Set(s.cast.map(c=>c.id)).size,1303);
  assert.equal(new Set(s.cast.map(c=>c.work)).size,22);
  assert.equal(candidates(s,'character').length,218);
  assert.equal(s.stages.length,20);
  assert.equal(Object.values(s.pools).flat().length,548);
});
test('3連の固定、重複防止、お休み除外、世界観',()=>{
  const s=initial();
  s.locks.relationship=true;
  for(let i=0;i<150;i++){
    const list=draw(s,null,3);
    assert.equal(new Set(list.map(x=>x.situation)).size,3);
    for(const d of list){
      assert.equal(d.relationship,s.draft.relationship);
      assert.ok(!findChar(s,d).archived);
      assert.doesNotMatch(d.situation,/スマホ|電車|スマートフォン|コンビニ|学校/);
    }
  }
});
test('作品・身長の絞り込み、単独抽選、空の抽選範囲',()=>{
  const s=initial();
  s.filter.work='ジョジョの奇妙な冒険';
  s.filter.min='180';
  for(let i=0;i<20;i++){
    const d=draw(s,'character')[0],c=findChar(s,d);
    assert.ok(c.heightCm>=180);
    assert.equal(c.work,s.filter.work);
    assert.deepEqual({...d,character:s.draft.character},s.draft);
  }
  s.filter.favorites=true;
  assert.throws(()=>draw(s),/候補/);
});
test('固定文・出力先・作品別設定・カルテの分離',()=>{
  const s=initial();
  s.draft.character='jojo-p3-kakyoin';
  s.model='chatgpt';s.wrap=true;
  s.notes=[{char:s.draft.character,enabled:true,title:'一人称',body:'登場メモ'},{char:'another',enabled:true,body:'別キャラのメモ'},{char:s.draft.character,world:'modern',enabled:true,body:'現パロメモ'}];
  const t=compose(s);
  assert.match(t,/【キャラ】\n花京院典明\n/);
  assert.match(t,/登場メモ/);assert.match(t,/178cm/);
  assert.doesNotMatch(t,/18歳の成人版|コードブロックは使わない/);assert.match(t,/コードブロック（言語指定は text）/);
  assert.doesNotMatch(t,/ここに今回の条件が入ります|フォドラ|別キャラのメモ|現パロメモ/);
  s.world='modern';assert.match(compose(s),/現パロメモ/);
});
test('ひとひねりと履歴',()=>{
  const s=initial();
  s.draft.twist=suggestions(s.draft)[0];
  const old=snapshot(s);
  assert.match(compose(s),/雨が上がった/);
  s.draft=draw(s,'situation')[0];
  assert.equal(s.draft.twist,undefined);
  restore(s,old);assert.match(compose(s),/雨が上がった/);
});
test('旧版 v4 の主要データと新版の再読込',()=>{
  const s=initial(),c=findChar(s);
  const data={characters:[c],characterId:c.id,values:s.draft,novels:[{title:'雨',body:'雨音',snapshot:{character:c,...{situation:'夕立'}}}],presets:[],promptSettings:{entries:[{body:'一人称',title:'話し方',scope:{characterIds:[c.id]}}]}};
  const migrated=validate(migrate(data));
  assert.equal(migrated.books[0].name,'雨');
  assert.equal(migrated.notes[0].enabled,false);
  assert.equal(validate(JSON.parse(JSON.stringify(migrated))).draft.character,c.id);
  assert.throws(()=>validate({cast:[]}));
});
test('モブと年配キャラは初期の抽選から外し、若い版は残す',()=>{
  const s=initial(), pool=new Set(candidates(s,'character'));
  const active=s.cast.filter(c=>pool.has(c.id));
  assert.equal(active.filter(c=>c.work==='ジョーカー・ゲーム').length,11);
  for(const name of ['湯浅船長','原一等航海士','ジョセフ・ジョースター（3部）','ジョセフ・ジョースター（4部）','アイザック＝ネテロ','カセキ']){
    assert.equal(s.cast.find(c=>c.name===name)?.archived,true);
  }
  assert.ok(active.some(c=>c.name==='ジョセフ・ジョースター（2部）'));
});
test('一度だけお休みにし、固定、お気に入り、手動復帰を保護',()=>{
  const s=initial();
  delete s.castRevision;
  const [a,b,c]=s.cast.filter(c=>c.retiredIn===2);
  a.archived=b.archived=c.archived=false;
  b.favorite=true;s.draft.character=c.id;s.locks.character=true;
  validate(s);
  assert.equal(a.archived,true);
  assert.equal(b.archived,false);
  assert.equal(c.archived,false);
  a.archived=false;validate(s);
  assert.ok(candidates(s,'character').includes(a.id));
});
test('画面に収まらないシリーズ名・条件もプロンプトには全文を含める',()=>{
  const s=initial(),c=findChar(s);
  c.series='長いシリーズ名を持つ作品の特別編／第10話';
  s.draft.situation='二人で出かけた帰り道、雨が上がるまで軒先で待つ。'.repeat(5);
  s.draft.extra='帰り際に、明日も会いたいと言いかけてやめる。';
  const text=compose(s);
  for (const value of [c.series,s.draft.situation,s.draft.extra]) assert.ok(text.includes(value));
});
test('Ver.0.2.2 の第8章のみ差し替え、成人AUは明示時のみ',()=>{
  const s=initial();
  assert.ok(s.base.startsWith('# 夢小説生成プロンプト Ver.0.2.2'));
  const [before,after]=s.base.split(/\{\{ここに.*?\}\}/);
  assert.ok(before.endsWith('## 8. 今回の条件\n\n'));
  assert.ok(after.startsWith('\n\n## 9.'));
  const text=compose(s);
  assert.ok(text.startsWith(before+'【キャラ】')&&text.endsWith(after));
  assert.doesNotMatch(text,/\{\{|全員18歳以上|（成人版）/);
  assert.match(text,/コードブロックは使わない/);
  s.draft.free='全員成人のAU、花京院は32歳';
  assert.ok(compose(s).includes(s.draft.free));
});
test('旧版からの自動更新は一度だけ、手編集と保存済みの文は保持',()=>{
  const s=initial(),base=s.base;
  delete s.promptRevision;
  s.base='前（ここに今回の条件が入ります）後';
  s.books.push({name:'旧作',snap:snapshot(s),body:'',prompt:'保存した文'});
  validate(s);
  assert.equal(s.base,base);
  assert.equal(s.books[0].prompt,'保存した文');
  s.base=s.templates[0].base;
  validate(s);
  assert.equal(s.templates.length,1);
  assert.match(compose(s),/^前【キャラ】[\s\S]*後$/);
});
test('初期名の成人版の注記だけを除き、部の識別や独自名は保持',()=>{
  const s=initial();
  for(const c of s.cast.filter(c=>c.name.includes('成人版'))){
    s.draft.character=c.id;
    const text=compose(s);
    assert.doesNotMatch(text,/成人版/);
    if(c.name.includes('4部・'))assert.match(text,/広瀬康一（4部）/);
  }
  findChar(s).name='独自設定（成人版）';
  assert.match(compose(s),/独自設定（成人版）/);
});

// Exercise the browser storage code with injected connection failures.
function storageFixture(){
  const app=readFileSync(__dirname+'/dist/app.js','utf8');
  const storage=app.slice(app.indexOf("let storageReady="),app.indexOf("function commit("));
  const failures=[],writes=[],connections=[];
  let state;
  const indexedDB={open(){
    const request={};
    const db={closed:false,close(){this.closed=true},transaction(name,mode){
      const failure=failures.shift();
      if(this.closed||failure==="closing")throw new DOMException("The database connection is closing.","InvalidStateError");
      const tx={objectStore:()=>({
        get:()=>({result:structuredClone(state)}),
        put:data=>{tx.data=data;return {result:"state"}}
      })};
      queueMicrotask(()=>{
        if(failure==="disconnect"){db.onclose();return}
        if(failure){tx.error=new DOMException("write failed",failure);tx.onabort();return}
        if(mode==="readwrite"){state=tx.data;writes.push(state.wrap)}
        tx.oncomplete();
      });
      return tx;
    }};
    connections.push(db);
    queueMicrotask(()=>{request.result=db;request.onsuccess()});
    return request;
  }};
  const api=new Function("indexedDB",storage+";return {read:()=>transact(),write:storeState,ready:()=>storageReady=true}")(indexedDB);
  return {...api,failures,writes,connections};
}
test("接続終了後のコードブロック切替を再試行し、本棚を保持して再読込",async()=>{
  const db=storageFixture(),s=initial();
  await db.read();db.ready();
  s.books=[{body:"保存済み小説"}];
  db.failures.push("closing");
  s.wrap=true;await db.write(s);
  const restored=await db.read();
  assert.match(compose(restored),/コードブロック（言語指定は text）/);
  assert.deepEqual(restored.books,s.books);
  assert.ok(db.connections.every(c=>c.closed));
});
test("切断時も連打順に保存し、最後のOFFが残る",async()=>{
  const db=storageFixture(),s=initial();db.ready();
  db.failures.push("disconnect","", "AbortError");
  s.wrap=true;const first=db.write(s);
  s.wrap=false;await Promise.all([first,db.write(s)]);
  assert.deepEqual(db.writes,[true,false]);
  assert.match(compose(await db.read()),/コードブロックは使わない/);
});
test("一時モードは書き込まず、再試行失敗や容量不足後も次の保存が可能",async()=>{
  const db=storageFixture(),s=initial();
  await assert.rejects(db.write(s),/一時モード/);
  assert.equal(db.connections.length,0);
  db.ready();db.failures.push("closing","closing","QuotaExceededError");
  await assert.rejects(db.write(s),/保存できませんでした/);
  await assert.rejects(db.write(s),/空き容量/);
  await db.write(s);
  assert.deepEqual(db.writes,[false]);
});
test('候補が各2件でも3連で別の組み合わせを3つ提示する',()=>{
  const s=initial();
  s.locks={character:true,relationship:true,situation:true};
  s.pools.mood=['甘い','切ない'];s.pools.extra=['手を繋ぐ','名前を呼ぶ'];
  const fixedDraw=new Function('Math',source+';return draw')({random:()=>0,floor:Math.floor});
  const list=fixedDraw(s,null,3);
  assert.equal(new Set(list.map(x=>x.mood+x.extra)).size,3);
});
test('舞台の世界観を変更した後は履歴から戻しても矛盾しない',()=>{
  const s=initial();
  s.stage=s.stages[0].id;s.world='modern';
  const prev=snapshot(s);s.stages[0].worldMode='school';
  restore(s,prev);assert.equal(s.world,'school');
});
test('破損した本棚・キャラデータを復元前に拒否する',()=>{
  const s=initial(),b={id:'book',snap:snapshot(s),name:'一冊',body:'',prompt:'本文'};
  s.books=[b];validateImport(s);s.books=[b,{...b}];assert.throws(()=>validateImport(s));
  s.books=[b];b.snap.character.name=42;assert.throws(()=>validateImport(s));
  s.books=[];s.cast.push(s.cast[0]);assert.throws(()=>validateImport(s));
});
test('キャラ編集で検証エラーになっても今回の夢主設定を消さない',()=>{
  const app=readFileSync(__dirname+'/dist/app.js','utf8');
  const s=initial();s.draft.personal={common:'今回の設定',work:'作品別'};
  const save=new Function('s','val',app.slice(app.indexOf('function saveChar('),app.indexOf('Object.assign(actions',app.indexOf('function saveChar(')))+';return saveChar')(s,()=> '');
  assert.throws(()=>save(s.draft.character),/名前と作品/);
  assert.equal(s.draft.personal.common,'今回の設定');
});
test('フォームの誤閉じ防止と、保存失敗時の操作復帰',async()=>{
  const app=readFileSync(__dirname+'/dist/app.js','utf8');
  const dlg={inert:false,addEventListener(){}},field={value:"最初"};
  const api=new Function("dlg","$","confirm","storeState","const context={};"+app.slice(app.indexOf('function watchEdits('),app.indexOf('function close()'))+';return {watchEdits,canDismiss,persistReplacement}')(dlg,()=>field,()=>false,async()=>{throw Error("保存失敗")});
  api.watchEdits("title");assert.equal(api.canDismiss(),true);
  field.value="変更";assert.equal(api.canDismiss(),false);
  field.value="最初";const pending=api.persistReplacement({});
  assert.equal(api.canDismiss(),false);await assert.rejects(pending,/保存失敗/);
  assert.equal(api.canDismiss(),true);
});
test('初回と未変更の旧サンプルは三日月宗近。選択済み・固定・編集済みは維持',()=>{
  const s=initial();
  assert.equal(findChar(s).name,'三日月宗近');
  assert.equal(findChar(s).work,'刀剣乱舞ONLINE');
  assert.match(compose(s),/【キャラ】\n三日月宗近\n/);
  assert.match(compose(s),/成人女性の審神者/);
  assert.doesNotMatch(compose(s),/ジョジョ|花京院/);
  const old=()=>{const x=initial();delete x.openingRevision;x.draft.character='jojo-p3-kakyoin';return x};
  const a=old();assert.ok(updateOpening(a));assert.equal(a.draft.character,s.draft.character);
  a.draft.character='jojo-p3-kakyoin';assert.equal(updateOpening(a),false);
  for(const change of [x=>x.locks.character=true,x=>x.history.push(snapshot(x)),x=>x.draft.free='追記',x=>x.draft.character=x.cast[0].id]){
    const x=old();change(x);const d=structuredClone(x.draft);updateOpening(x);assert.deepEqual(x.draft,d);
  }
});
