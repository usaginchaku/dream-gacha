const {readFileSync} = require('node:fs');
const assert = require('node:assert/strict');
const {test} = require('node:test');
const source = ['cast','seed','encounters','story','bonds','engine','twists'].map(file => readFileSync(__dirname+'/dist/'+file+'.js','utf8')).join('\n');
const {fits,checkTwist,SEED,initial,updateOpening,validate,validateImport,draw,compose,findChar,candidates,snapshot,restore,suggestions,migrate} =
  new Function(source+'\nreturn {fits,checkTwist,SEED,initial,updateOpening,validate,validateImport,draw,compose,findChar,candidates,snapshot,restore,suggestions,migrate}')();
test('キャラ・舞台・候補',()=>{
  const s=validate(initial());
  assert.equal(new Set(s.cast.map(c=>c.id)).size,1290);
  assert.equal(new Set(s.cast.map(c=>c.work)).size,22);
  assert.equal(candidates(s,'character').length,264);
  assert.equal(s.stages.length,20);
  assert.equal(Object.values(s.pools).flat().length,847);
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
      assert.ok(fits(d.situation,s.world,findChar(s,d)));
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
  assert.ok(compose(s).includes(old.draft.twist));
  s.pools.situation=["散歩"];s.draft=draw(s,"situation")[0];
  assert.equal(s.draft.twist,undefined);
  restore(s,old);assert.ok(compose(s).includes(old.draft.twist));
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
  assert.equal(s.cast.filter(c=>c.work==='ジョーカー・ゲーム').length,11);
  for(const name of ['ジョセフ・ジョースター（3部）','ジョセフ・ジョースター（4部）','アイザック＝ネテロ','カセキ']){
    assert.equal(s.cast.find(c=>c.name===name)?.archived,true);
  }
  assert.ok(active.some(c=>c.name==='ジョセフ・ジョースター（2部）'));
});
test('作品別JSONの検証、生成物とキャッシュキーの同期',()=>{
  const {build,compile}=require('./cast/build.cjs');
  assert.deepEqual(build(true),initial().cast);
  const row={id:'sample',name:'サンプル',draw:1};
  const make=(...characters)=>compile([['test.json',{work:'作品',characters}]]);
  assert.equal(make(row)[0].heightText,'');
  assert.throws(()=>make(row,{...row,name:'別名'}),/ID/);
  assert.throws(()=>make(row,{...row,id:'other'}),/重複/);
  for(const bad of [{draw:2},{draw:false},{heightText:'不明'},{heightText:'175cm（原作）',heightStatus:'公称'},
    {heightText:'175cm',heightStatus:'公称',heightCm:174},{heightText:'約175〜170cm',heightStatus:'推定'}]){
    assert.throws(()=>make({...row,...bad}));
  }
});
test('棚卸し後のID、追加キャラの部別人数、抽選とお休み',()=>{
  const s=initial(),change=require('./cast/migrations/v3.json');
  const byId=new Map(s.cast.map(c=>[c.id,c]));
  assert.deepEqual([change.removed.length,change.added.length,change.resume.length],[81,68,18]);
  assert.ok(change.removed.every(id=>!byId.has(id)));
  assert.ok(change.resume.every(id=>byId.get(id)?.archived===false));
  assert.ok(change.added.every(id=>byId.has(id)));
  for(const [series,total,active] of [['6部',18,7],['7部',20,11],['8部',18,4],['9部',12,7]]){
    const group=s.cast.filter(c=>c.work==='ジョジョの奇妙な冒険'&&c.series===series);
    assert.equal(group.length,total);
    assert.equal(group.filter(c=>!c.archived).length,active);
  }
  assert.equal(byId.get('jojo-p4-koichi').name,'広瀬康一');
  assert.equal(byId.get('jojo-p6-enrico-pucci').heightCm,195);
  assert.equal(byId.get('jojo-p6-narciso-anasui').heightCm,183);
  assert.equal(byId.get('char-mtpmpjkm-oi9dlu').heightCm,184);
  assert.equal(byId.get('jojo-p9-yokohama').heightCm,156.2);
  assert.equal(byId.get('pack-ae1abf7c58c0db').heightCm,null);
  s.filter.min='190';
  assert.ok(candidates(s,'character').includes('seed-0030'));
  s.filter.max='190';
  assert.ok(!candidates(s,'character').includes('seed-0030'));
});
test('全キャラで身長は値だけ。不明は見出しごと省き、推定・小数・範囲を保つ',()=>{
  const s=initial();
  s.base='（ここに今回の条件が入ります）';
  for(const c of s.cast){
    s.draft.character=c.id;
    const prompt=compose(s);
    assert.doesNotMatch(prompt,/【公称身長】|【原作の身長|公称値を確認|JoJo Wiki|アニメ設定画/);
    const value=prompt.match(/【身長】\n([^\n]*)/);
    assert.equal(value?.[1],c.heightText||undefined,c.name);
    if(value)assert.match(value[1],/^約?\d+(?:\.\d+)?(?:〜\d+(?:\.\d+)?)?cm超?$/);
  }
  s.format.age='全員成人AU';
  const c=findChar(s);
  Object.assign(c,{heightText:'約175cm（資料の注釈）',heightCm:175,heightNote:'管理用メモ',heightSource:'資料'});
  assert.match(compose(s),/【身長】\n約175cm\n/);
  assert.doesNotMatch(compose(s),/管理用メモ|資料/);
  c.heightText='不明（公称値を確認できず）';c.heightCm=null;
  assert.doesNotMatch(compose(s),/【身長】|不明（公称/);
});
test('旧一覧に一度だけ反映し、個人追加、手動のお休み、本棚の完成文を保持',()=>{
  const s=initial(),change=require('./cast/migrations/v3.json');
  s.castRevision=2;
  s.cast=s.cast.filter(c=>!change.added.includes(c.id));
  const original={id:'mine',name:'自作',work:'自作',tags:[],heightText:'172cm',heightCm:172};
  s.cast.unshift(original);
  s.cast.push(...change.removed.map(id=>({id,name:'編集済み',work:'作品',favorite:true,tags:[]})));
  const c=s.cast.find(x=>x.id==='seed-0015');
  c.archived=true;c.favorite=true;
  const k=s.cast.find(x=>x.id==='seed-0027');
  k.name+='（成人版）';k.heightCm=null;k.heightText='不明';
  s.draft.character='hxh-killua';s.locks.character=true;
  s.notes.push({id:'n',char:s.draft.character,title:'メモ',body:'カルテ',enabled:true});
  s.books.push({id:'b',name:'作品',body:'本文',prompt:'保存済み',snap:snapshot(s)});
  validateImport(s);
  assert.equal(s.cast.length,1291);
  assert.equal(findChar(s),k);
  assert.ok(s.locks.character&&c.favorite&&!c.archived);
  assert.equal(s.notes[0].char,k.id);
  assert.ok(compose(s).includes('カルテ'));
  assert.equal(k.name,'キルア＝ゾルディック');
  assert.equal(k.heightCm,158);
  assert.ok(s.cast.includes(original));
  assert.equal(s.books[0].prompt,'保存済み');
  restore(s,s.books[0].snap);
  assert.equal(findChar(s),k);
  assert.equal(s.books[0].snap.draft.character,'hxh-killua');
  c.archived=true;
  const saved=structuredClone(s);
  assert.deepEqual(validateImport(s),saved);
});
test('片方しかない旧版バックアップでも重複を統合する',()=>{
  const c={id:'hxh-killua',name:'キルア（成人版）',work:'HUNTER×HUNTER'};
  const s=validateImport(migrate({characters:[c],characterId:c.id}));
  assert.equal(findChar(s).name,'キルア＝ゾルディック');
  assert.ok(!s.cast.some(x=>x.id===c.id));
});
test('統合先のない削除対象は固定を外し、過去の履歴で一覧に復活させない',()=>{
  const s=initial();
  delete s.castRevision;
  s.draft.character='jojo-p1-zeppeli-father';s.locks.character=true;
  s.draft.personal={common:'専用',work:''};
  s.cast.push({id:s.draft.character,name:'ツェペリの父',work:'ジョジョの奇妙な冒険',tags:[],favorite:true});
  s.history=[snapshot(s)];
  validateImport(s);
  assert.equal(s.locks.character,false);
  assert.equal(s.draft.personal,undefined);
  assert.ok(findChar(s));
  assert.throws(()=>restore(s,s.history[0]),/登録されていません/);
  assert.equal(s.cast.length,1290);
});
test('画面に収まらないシリーズ名・条件もプロンプトには全文を含める',()=>{
  const s=initial(),c=findChar(s);
  c.series='長いシリーズ名を持つ作品の特別編／第10話';
  s.draft.situation='二人で出かけた帰り道、雨が上がるまで軒先で待つ。'.repeat(5);
  s.draft.extra='帰り際に、明日も会いたいと言いかけてやめる。';
  const text=compose(s);
  for (const value of [c.series,s.draft.situation,s.draft.extra]) assert.ok(text.includes(value));
});
test('Ver.0.2.7 の第8章のみ差し替え、成人AUは明示時のみ',()=>{
  const s=initial();
  assert.ok(s.base.startsWith('# 夢小説生成プロンプト Ver.0.2.7'));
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
test("人物の判断と場面のつながりの指示は関係性や出力先を限定しない",()=>{
  const s=initial();
  const old=new Function(source+";return standardBase024")();
  const limits=text=>text.slice(text.indexOf("描写の上限："),text.indexOf("## 3."));
  assert.equal(limits(s.base),limits(old));
  for(const phrase of ["好意の強さと","本来の思いやり","シチュエーションの中心となる行動ややり取り","第三者が関わる場合",
    "夢主の人柄と相手との距離感","気遣いや自制を描く場合","途中だった行動","口癖や固有名詞を外しても",
    "指定のない展開や結末","場所や状況だけが指定","この相手だからこそ","「今回だけの追加指定」を優先"]){
    assert.equal(s.base.split(phrase).length,2,phrase);
  }
  assert.doesNotMatch(s.base,/恋愛的な緊張を作ってください|恋愛の山場|やり取りが見せ場なら|今回だけの自由記述/);
  for(const model of ["generic","gemini","claude","muse","chatgpt"]){
    s.model=model;
    for(const rel of ["恋愛には発展しない友情","恋人同士"]){
      s.draft.relationship=rel;
      s.draft.situation="駅で落とし物を届ける";
      const output=compose(s);
      assert.ok(output.includes("【関係性】\n"+rel+"\n\n【シチュエーション】\n"+s.draft.situation));
      if(rel==="恋愛には発展しない友情")assert.match(output,/結末まで友人として扱う/);
      assert.ok(output.startsWith(s.base.split("## 8.")[0]));
    }
  }
});
test("人物資料の選択と明示指定の優先を全出力先で共有する",()=>{
  const s=initial();
  s.draft.personal={common:"毛先が肩に届く。",work:"地元で育った。"};
  s.draft.free="声に気づく場面を描いてください。";
  for(const model of ["generic","gemini","claude","muse","chatgpt"]){
    s.model=model;
    const t=compose(s);
    assert.match(t,/本文で触れない事柄も含め、設定との整合性/);
    assert.match(t,/最後まで描写しなくて構いません。.*明示的に描写を求められた要素は優先/);
    assert.match(t,/言い換えや比喩を使うこと自体を目的にしたりしない/);
    assert.match(t,/【夢主設定・人物資料】\n毛先が肩に届く。\n\n【作品別の夢主設定・人物資料・刀剣乱舞ONLINE】\n地元で育った。/);
    assert.match(t,/【今回だけの追加指定】\n声に気づく場面を描いてください。/);
    assert.match(t,/## 9\.[\s\S]*人物設定を紹介するためだけの描写や台詞/);
  }
  s.draft.personal={common:"",work:""};
  assert.doesNotMatch(compose(s),/【[^】]*人物資料】|【作品別の夢主設定/);
});
test("0.2.6からの変更は版と第9章の冒頭二項だけで、旧標準も第8章の表現を保つ",()=>{
  const old=new Function(source+";return standardBase026")();
  assert.equal(require("node:crypto").createHash("sha256").update(old).digest("hex"),
    "114b52259d846ab4098c0862de52a57617d081760763d95bb09db3a5e4e2d48c");
  const update=text=>text.replace("Ver.0.2.6","Ver.0.2.7")
    .replace("- 口癖や固有名詞を外しても、肝心な場面での選択とその理由に、その人物らしさが残るか。\n"+
      "- シチュエーションの中心を場面として描いたか。どのやり取りに、この二人ならではの魅力が表れているか。",
      "- 口癖や固有名詞を外しても、二人の着眼点や選択の理由から、それぞれの人柄と今の関係が伝わるか。\n"+
      "- シチュエーションの中心を場面として描き、そこに至るきっかけも読者が自然に辿れるか。");
  const s=initial();
  assert.equal(s.base,update(old));
  s.draft.personal={common:"休日は楽団で演奏する。",work:"演奏会の帰り道。"};
  Object.assign(s.format,{voice:"文学的（現代語）",pov:"キャラクター視点・三人称",age:"全員成人AU"});
  for(const model of ["generic","gemini","claude","muse","chatgpt"])for(const wrap of [false,true]){
    Object.assign(s,{model,wrap});
    for(const rel of ["二人とも自分の恋心に気づいている","恋愛には発展しない友情"]){
      s.draft.relationship=rel;
      const before=compose({...s,base:old});
      assert.match(before,/【夢主設定・人物資料】/);
      assert.match(before,/心の動きや言葉と仕草の機微/);
      assert.match(before,/【関係性の補足】/);
      assert.match(before,rel.startsWith("二人")?/二人とも自分の恋心は自覚している/:/結末まで友人として扱う/);
      assert.equal(compose(s),update(before));
    }
  }
});
test("0.2.6の未編集標準を一度だけ更新し、手編集・復元・本棚・履歴・設定を保持する",()=>{
  const [old,older]=new Function(source+";return [standardBase026,standardBase025]")();
  const s=initial();
  s.base=old;s.promptRevision="0.2.6";s.templates=[{time:1,base:older}];
  s.style="短い会話を中心に";s.format.voice="文学的";
  s.presets=[{id:"p",name:"練習用",auto:true,work:findChar(s).work,direction:"夕方"}];
  s.books.push({id:"book",name:"保存済み",body:"本文",snap:snapshot(s),prompt:compose(s)});
  s.history.push(snapshot(s));
  for(const load of [validate,validateImport]){
    const next=load(structuredClone(s));
    assert.equal(next.promptRevision,"0.2.7");
    assert.equal(next.base,initial().base);
    for(const k of ["draft","books","history","presets","style","format"])assert.deepEqual(next[k],s[k]);
    assert.deepEqual(load(next).templates.map(t=>t.base),[old,older]);
    next.base=next.templates[0].base;
    assert.equal(compose(load(next)),s.books[0].prompt);
    for(const base of [old+"\n追記",older]){
      const manual=load({...structuredClone(s),base});
      assert.equal(manual.base,base);
      assert.deepEqual(manual.templates,s.templates);
    }
  }
  delete s.promptRevision;
  assert.equal(validateImport(s).base,initial().base);
});
test("0.2.5の標準だけを更新し、戻したときに当時の文体・関係の推移を含む全文を再現する",()=>{
  const [old,older]=new Function(source+";return [standardBase025,standardBase024]")();
  assert.equal(require("node:crypto").createHash("sha256").update(old).digest("hex"),
    "76a0004c5b40e6603b196b64991e91e374e4f8f3774ccb58a506b9654583d768");
  const s=initial();
  s.base=old;s.promptRevision="0.2.5";s.templates=[{time:1,base:older}];
  s.draft.relationship="二人とも自分の恋心に気づいている";
  s.format.voice="文学的（現代語）";
  const before=compose(s);
  assert.match(before,/感情を自覚するまでの遠回り/);
  assert.match(before,/【関係の推移】\n物語の冒頭で/);
  s.books.push({id:"book",name:"旧作",body:"本文",snap:snapshot(s),prompt:before});
  s.history.push(snapshot(s));
  for(const load of [validate,validateImport]){
    const next=load(structuredClone(s));
    assert.equal(next.base,initial().base);
    assert.equal(next.promptRevision,"0.2.7");
    for(const k of ["draft","format","books","history"])assert.deepEqual(next[k],s[k]);
    assert.deepEqual(validate(next).templates.map(t=>t.base),[old,older]);
    assert.doesNotMatch(compose(next),/物語の冒頭で|感情を自覚するまでの遠回り/);
    next.base=next.templates[0].base;
    assert.equal(compose(validateImport(next)),before);
  }
  for(const base of [old+"\n追記",older]){
    const manual=validateImport({...structuredClone(s),base});
    assert.equal(manual.base,base);assert.deepEqual(manual.templates,s.templates);
  }
  delete s.promptRevision;
  assert.equal(validateImport(s).base,initial().base);
});
test("0.2.4から更新しても夢主と執筆の補足・本棚を保ち、過去の固定文から元の全文に戻せる",()=>{
  const [older,old]=new Function(source+";return [standardBase023,standardBase024]")();
  assert.equal(require("node:crypto").createHash("sha256").update(old).digest("hex"),
    "581aa177d06a2f63e365a4cb569546a71fb2c375ce504924c97e7c4ff6781560");
  const s=initial();
  s.base=old;s.promptRevision="0.2.4";s.templates=[{time:1,base:older}];
  s.draft.relationship="恋人同士";
  s.draft.personal={common:"夢主の情報",work:"舞台別の情報"};
  s.presets=[{id:"p",name:"作品別",auto:true,work:findChar(s).work,direction:"短い夏の一日"}];
  const before=compose(s);
  assert.match(before,/【夢主設定・人物資料】\n夢主の情報/);
  assert.match(before,/【執筆の補足】\n短い夏の一日/);
  s.books.push({id:"book",name:"既刊",body:"本文",snap:snapshot(s),prompt:before});
  const chapter=t=>t.split("## 8. 今回の条件")[1].split("## 9.")[0];
  for(const load of [validate,validateImport]){
    const next=load(structuredClone(s));
    assert.equal(next.base,initial().base);
    assert.equal(next.promptRevision,"0.2.7");
    assert.deepEqual(next.books,s.books);
    assert.equal(chapter(compose(next)),chapter(before));
    assert.deepEqual(validate(next).templates.map(t=>t.base),[old,older]);
    next.base=next.templates[0].base;
    assert.equal(compose(validate(next)),before);
  }
  for(const base of [old+"\n追記",older,SEED.base]){
    const manual=validateImport({...structuredClone(s),base});
    assert.equal(manual.base,base);
    assert.deepEqual(manual.templates,s.templates);
  }
  delete s.promptRevision;
  assert.equal(validateImport(s).base,initial().base);
});
test("0.2.3の標準だけを一度更新し、保存作品、手編集、旧版への切替を保つ",()=>{
  const old=new Function(source+";return standardBase023")();
  assert.ok(old.startsWith("# 夢小説生成プロンプト Ver.0.2.3"));
  const s=initial();
  s.promptRevision="0.2.3";s.base=old;
  s.books.push({id:"book",name:"旧作",body:"保存済み本文",snap:snapshot(s),prompt:compose(s)});
  const next=validateImport(structuredClone(s));
  assert.equal(next.base,initial().base);
  assert.equal(next.promptRevision,"0.2.7");
  assert.deepEqual(next.books,s.books);
  assert.deepEqual(validate(next).templates.map(t=>t.base),[old]);
  for(const base of [old+"\n追記",SEED.base]){
    const custom=validate({...structuredClone(s),base});
    assert.equal(custom.base,base);
    assert.deepEqual(custom.templates,[]);
    assert.match(compose(custom),/【夢主設定】/);
  }
  next.base=old;
  assert.equal(validate(next).base,old);
});
test('旧版からの自動更新は一度だけ、手編集と保存済みの文は保持',()=>{
  const s=initial(),base=s.base;
  delete s.promptRevision;
  s.base='前（ここに今回の条件が入ります）後';
  s.books.push({name:'旧作',snap:snapshot(s),body:'',prompt:'保存した文'});
  validate(s);
  assert.equal(s.base,"前（ここに今回の条件が入ります）後");
  assert.equal(s.books[0].prompt,'保存した文');
  assert.equal(s.templates.length,0);
  validate(s);
  assert.equal(s.templates.length,0);
  assert.match(compose(s),/^前【キャラ】[\s\S]*後$/);
});
test('初期名の成人版の注記だけを除き、部の識別や独自名は保持',()=>{
  const s=initial();
  assert.ok(s.cast.every(c=>!c.name.includes('成人版')));
  s.draft.character='jojo-p6-jotaro-kujo';
  assert.match(compose(s),/空条承太郎（6部）/);
  findChar(s).name='独自設定（成人版）';
  assert.match(compose(s),/独自設定（成人版）/);
});

// Exercise the browser storage code with injected connection failures.
function storageFixture(){
  const app=readFileSync(__dirname+'/dist/app.js','utf8');
  const storage=app.slice(app.indexOf("let storageReady="),app.indexOf("function commit("));
  const failures=[],writes=[],connections=[];
  let state,saveToken;
  const indexedDB={open(){
    const request={};
    const db={closed:false,close(){this.closed=true},transaction(name,mode){
      const failure=failures.shift();
      if(this.closed||failure==="closing")throw new DOMException("The database connection is closing.","InvalidStateError");
      const tx={objectStore:()=>({
        get:key=>{
          const request={result:structuredClone(key==="saveToken"?saveToken:state)};
          if(key==="saveToken")tx.tokenRequest=request;
          return request;
        },
        put:(data,key)=>{if(key==="saveToken")tx.token=data;else tx.data=data;return {result:key}}
      })};
      queueMicrotask(()=>{
        if(failure==="disconnect"){db.onclose();return}
        if(failure){tx.error=new DOMException("write failed",failure);tx.onabort();return}
        tx.tokenRequest.onsuccess?.();
        if(mode==="readwrite"&&tx.data){state=tx.data;saveToken=tx.token;writes.push(state.wrap)}
        tx.oncomplete();
      });
      return tx;
    }};
    connections.push(db);
    queueMicrotask(()=>{request.result=db;request.onsuccess()});
    return request;
  }};
  const api=new Function("indexedDB",storage+";return {read:()=>transact(),write:storeState,ready:()=>storageReady=true}")(indexedDB);
  return {...api,failures,writes,connections,otherTab:()=>{saveToken=crypto.randomUUID()}};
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
  assert.match(compose(s),/審神者/);
  assert.doesNotMatch(compose(s),/ジョジョ|花京院/);
  const old=()=>{const x=initial();delete x.openingRevision;x.draft.character='jojo-p3-kakyoin';return x};
  const a=old();assert.ok(updateOpening(a));assert.equal(a.draft.character,s.draft.character);
  a.draft.character='jojo-p3-kakyoin';assert.equal(updateOpening(a),false);
  for(const change of [x=>x.locks.character=true,x=>x.history.push(snapshot(x)),x=>x.draft.free='追記',x=>x.draft.character=x.cast[0].id]){
    const x=old();change(x);const d=structuredClone(x.draft);updateOpening(x);assert.deepEqual(x.draft,d);
  }
});
test("0.2.2の標準のみ移行。編集済み候補と共通・作品別・今回の設定を保持",()=>{
  const s=initial();
  delete s.format;delete s.personas;delete s.prefs;delete s.avoid;
  s.base=SEED.base;s.promptRevision="0.2.2";s.hero=SEED.hero;s.byWork=SEED.byWork;
  s.pools=structuredClone(SEED.pools);s.pools.extra.push("個人用");
  s.draft.personal={common:"今回",work:"分岐"};
  const next=validateImport(JSON.parse(JSON.stringify(s)));
  assert.equal(next.templates[0].base,SEED.base);
  assert.equal(next.hero,s.hero);assert.deepEqual(next.byWork,s.byWork);
  assert.deepEqual(next.pools.extra,s.pools.extra);assert.ok(next.pools.relationship.includes("初対面"));
  assert.match(compose(next),/今回\n\n【作品別の夢主設定・人物資料・刀剣乱舞ONLINE】\n分岐/);
  assert.doesNotMatch(compose(next),/成人女性の審神者/);
  next.base=SEED.base;validate(next);assert.equal(next.base,SEED.base);
});
test("全モデルの仕様・年齢・出力形式・自由記述と未使用のカスタム値",()=>{
  const s=initial();s.draft.character="jojo-p3-kakyoin";
  Object.assign(s.format,{age:"全員成人AU",voice:"文学的",size:"カスタム",sizeText:"約4300字",pov:"キャラクター視点・一人称"});
  s.style="記憶を辿るように";s.avoid="死別";
  const common=compose(s);
  for(const model of ["generic","gemini","claude","muse","chatgpt"]){
    s.model=model;s.wrap=false;
    const t=compose(s);
    assert.ok(t.startsWith(common));
    for(const key of ["18歳以上","遠回り","約4300字","キャラ本人の一人称","死別","記憶を辿るように"])assert.equal(t.split(key).length,2,key);
    assert.doesNotMatch(t,/5,000字|（成人版）/);
    s.wrap=true;
    assert.doesNotMatch(compose(s),/コードブロックは使わない/);
    assert.equal(compose(s).split(SEED.wrap).length,2);
  }
  s.format.size="掌編";s.format.age="原作年齢";s.format.voice="スタンダード";
  assert.doesNotMatch(compose(s),/約4300字|全員が18歳以上|やや古風で品/);
});
test("原作の設備と未知の作品、世界観と絞り込みを併用",()=>{
  const s=initial(),c=findChar(s,{character:"jojo-p3-kakyoin"});
  assert.ok(fits("固定電話、ゲームセンター、駅、フィルムカメラ","canon",c));
  assert.ok(!fits("スマホで配信","canon",c));
  assert.ok(fits("学校の放課後","canon",{work:"ヒカルの碁"}));
  assert.ok(fits("ホテル","canon",{work:"新作"}));
  assert.ok(!fits("スマホ","canon",findChar(s)));
  s.filter.work=c.work;s.filter.series=c.series;s.pools.situation=["駅","スマホ"];
  assert.equal(draw(s)[0].situation,"駅");
});
test("時系列を補い、手動・固定を維持。全固定と解除",()=>{
  const s=initial();
  s.draft.relationship="初対面 ＋ 主人公だけ恋心を自覚済み";
  assert.match(compose(s),/物語中の変化/);
  s.draft.relationship="恋人同士";s.draft.situation="告白された直後";
  assert.match(compose(s),/改めて気持ち/);
  for(const k of Object.keys(s.pools))s.locks[k]=true;
  s.locks.character=true;assert.throws(()=>draw(s),/固定/);
  s.locks.mood=false;const [d]=draw(s);
  assert.deepEqual({...d,mood:s.draft.mood},s.draft);
});
test("ひとひねりの条件を再評価し、先頭候補を分散",()=>{
  const d=initial().draft,a=suggestions(d),b=suggestions(d,a);
  assert.equal(new Set([...a,...b]).size,6);
  d.twist=a[0];d.situation="雨の日";checkTwist(d);assert.equal(d.twist,a[0]);
  d.situation="散歩";checkTwist(d);assert.ok(!d.twist);
  d.situation="二人で過ごす";d.relationship="喧嘩中";d.mood="怒っている";d.extra="";
  d.twist=suggestions(d)[0];d.relationship="同僚";checkTwist(d);assert.ok(d.twist);
  d.mood="穏やか";checkTwist(d);assert.ok(!d.twist);
  d.twist=b[2];checkTwist(d);assert.ok(d.twist);
});
test("自動適用・標準・個別上書き・本棚復元・バックアップ",()=>{
  const s=initial(),item={name:"標準",body:"旅人",id:"1",work:"",world:"",stage:"",char:"",auto:false};
  s.personas=[item,{...item,id:"2",body:"剣士",auto:true,work:findChar(s).work,world:"canon"}];
  s.defaultPersona="1";s.prefs.extra={"キスあり":"rest","余韻重視":"fav"};s.avoid="流血";
  assert.ok(!candidates(s,"extra").includes("キスあり"));
  assert.match(compose(s),/剣士/);assert.doesNotMatch(compose(s),/旅人|審神者/);
  const snap=snapshot(s);s.world="modern";assert.match(compose(s),/旅人/);
  s.draft.personal={common:"記者",work:""};assert.match(compose(s),/記者/);
  s.personas.pop();s.format.size="長め";
  s.books.push({id:"b",name:"本",prompt:"手編集",body:"",snap});
  const t=validateImport(JSON.parse(JSON.stringify(s)));
  restore(t,t.books[0].snap);
  assert.match(compose(t),/剣士/);assert.doesNotMatch(compose(t),/記者|長め/);
  assert.deepEqual(s.prefs,t.prefs);assert.equal(t.avoid,"流血");
  t.prefs.extra["余韻重視"]="broken";assert.throws(()=>validateImport(t));
});
test("異なる年代の完成プロンプト全体に全章・条件が各1回だけ含まれる",()=>{
  const s=initial();
  for(const work of ["刀剣乱舞ONLINE","ジョーカー・ゲーム","ヒカルの碁","ジョジョの奇妙な冒険"]){
    s.draft.character=s.cast.find(c=>!c.archived&&c.work===work).id;
    const t=compose(s);
    assert.deepEqual([...t.matchAll(/^## (\d)\./gm)].map(m=>m[1]),Array.from("123456789"));
    assert.equal(t.split("【キャラ】").length,2);assert.ok(t.includes("【作品】\n"+work));
    for(const k of Object.keys(s.pools))assert.ok(t.includes(s.draft[k]));
    assert.doesNotMatch(t,/undefined|\{\{|\[object Object\]/);
  }
});
test("大学パロの標準文だけ年齢に合わせて調整し、舞台の手編集を保つ",()=>{
  const s=initial(),t=s.stages.find(x=>x.title.includes("大学・専門学校"));
  s.stage=t.id;s.world=t.worldMode;
  assert.doesNotMatch(compose(s),/成人設定を保ち/);
  s.format.age="全員成人AU";assert.match(compose(s),/成人設定を保ち/);
  s.format.age="原作年齢";t.body+="\n独自の設定";assert.ok(compose(s).includes(t.body));
});
test("目印が重複しても条件は一度だけ。置換記号を含む自由入力も保持",()=>{
  const s=initial();s.draft.free="$& 記録";
  s.base+="（ここに今回の条件が入ります）";
  const t=compose(s);
  assert.equal(t.split("【キャラ】").length,2);
  assert.ok(t.includes(s.draft.free));assert.doesNotMatch(t,/ここに今回の条件/);
});
const {linePlan}=new Function(readFileSync(__dirname+'/dist/lines.js','utf8')+';return {linePlan}')();
test("長い名前は中黒や括弧を優先。登録名と候補の全文を保持する",()=>{
  const s=initial();
  const split=(t,w,name)=>linePlan(t,i=>i,w,name).lines;
  assert.deepEqual(split("ジョセフ・ジョースター（2部）",10,true),["ジョセフ・","ジョースター（2部）"]);
  for(const width of [9,11,16]){
    for(const [name,items] of [[true,s.cast.map(c=>c.name)],[false,Object.values(s.pools).flat()]]){
      for(const text of items){
        const lines=split(text,width,name);
        assert.equal(lines.join(""),text);
        for(const line of lines){
          assert.ok(line.length<=width);
          assert.doesNotMatch(line,/^[、。・）ー]|（$/);
        }
      }
    }
  }
});
test("助詞や活用語尾を取り残さず、文字のまとまりを保つ",()=>{
  for(const width of [9,10,11]){
    for(const [text,lines] of [
      ["甘く危険な駆け引きが続く",["甘く危険な","駆け引きが続く"]],
      ["軽口を言い合える対等な二人",["軽口を言い合える","対等な二人"]],
      ["友人に二人きりになるよう仕組まれる",["友人に二人きりに","なるよう仕組まれる"]]
    ])assert.deepEqual(linePlan(text,i=>i,width).lines,lines);
  }
  const emoji="🌙👩‍🎨";
  assert.deepEqual(linePlan(emoji,i=>i,2).lines,["🌙","👩‍🎨"]);
});
test("作品名は全22作品を保持し、空白や中黒で折り返す",()=>{
  const works=new Set(initial().cast.map(c=>c.work));
  const split=(text,width)=>linePlan(text,i=>i,width,"work").lines;
  for(const work of works)for(const width of [11,13,16]){
    const lines=split(work,width);
    assert.equal(lines.join(""),work);
    assert.ok(lines.every(line=>line.length<=width&&!/^[・ーッ]/.test(line)));
  }
  const title="ディズニー ツイステッドワンダーランド";
  assert.deepEqual(split(title,13),["ディズニー ","ツイステッドワンダーランド"]);
  assert.deepEqual(split(title,12),["ディズニー ツイステッド","ワンダーランド"]);
  assert.deepEqual(split("夜の図書館・雪の街の物語",8),["夜の図書館・","雪の街の物語"]);
});
test("長い所属名を省くときも正式な作品名を表示し、コピーには両方を収録",()=>{
  const s=initial(),c=s.cast.find(x=>x.name==="デイヴィス・クルーウェル");
  const app=readFileSync(__dirname+"/dist/app.js","utf8");
  const caption=new Function("esc",source+"\n"+app.slice(app.indexOf("function workCaption("),app.indexOf("function fitRows("))+";return workCaption")(x=>x);
  s.draft.character=c.id;
  const prompt=compose(s);
  assert.ok(caption(c).includes(">"+c.work+"</small>"));
  assert.ok(prompt.includes(c.work)&&prompt.includes(c.series));
  assert.equal(compose(s),prompt);
});

function seriesSetup(){
  const s=initial(),work="ジョジョの奇妙な冒険";
  s.draft.character="jojo-p3-kakyoin";
  s.style="共通の古語指定";s.avoid="全体の禁止事項";
  s.personas=[{id:"a",auto:false,work:"",char:"",world:"",stage:"",name:"旅人",body:"旅の記者"},
    {id:"b",auto:true,work,series:"9部",char:"",world:"",stage:"",name:"島",body:"島の住人"}];
  s.presets=[
    {id:"all",auto:true,work,name:"全体",size:"長め",voice:"会話中心"},
    {id:"old",auto:true,work,series:"3部",name:"旅",voice:"文学的",persona:"a",exclude:"旅先の禁止事項"},
    {id:"new",auto:true,work,series:"9部",name:"島",voice:"文学的（現代語）",style:"",direction:"波の音を拾う"},
    {id:"one",auto:true,char:"jojo-p9-jodio-joestar",name:"本人",pov:"キャラクター視点・一人称"}
  ];
  return validate(s);
}
test("3部から9部へ個別抽選。項目別に継承し文体・夢主・補足を混ぜない",()=>{
  const s=seriesSetup(),before=compose(s);
  assert.match(before,/やや古風で品/);
  assert.match(before,/全体の禁止事項\n旅先の禁止事項/);
  assert.match(before,/旅の記者/);assert.match(before,/共通の古語指定/);
  s.cast.forEach(c=>c.archived=c.id!=="jojo-p9-jodio-joestar");
  s.draft=draw(s,"character")[0];
  const after=compose(s);
  for(const text of ["文学的（現代語）","島の住人","波の音を拾う","全体の禁止事項","選択キャラ本人の一人称","約6,000〜9,000字"])assert.equal(after.split(text).length,2,text);
  assert.doesNotMatch(after,/やや古風で品|旅の記者|共通の古語指定|旅先の禁止事項|会話中心/);
  assert.equal(s.style,"共通の古語指定");assert.equal(s.format.voice,"おまかせ");
  findChar(s).work="別の作品";
  assert.doesNotMatch(compose(s),/島の住人|文学的（現代語）|波の音を拾う/);
});
test("3連の各候補で部を解決し履歴・本棚・JSON復元後も保存時の文章を再現",()=>{
  const s=seriesSetup();
  const ids=["jojo-p9-jodio-joestar","jojo-p3-jotaro","jojo-caesar"];
  s.cast.forEach(c=>c.archived=!ids.includes(c.id));
  const group=draw(s,null,3);
  assert.deepEqual(new Set(group.map(d=>d.character)),new Set(ids));
  for(const d of group){
    const snap=snapshot(s,d),prompt=compose({...s,draft:d});
    assert.equal(snap.format.voice,{"3部":"文学的","2部":"会話中心","9部":"文学的（現代語）"}[snap.character.series]);
    s.books.push({id:d.character,name:"保存",body:"",prompt,snap});
  }
  s.history=[snapshot(s)];
  const t=validateImport(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(t.presets,s.presets);
  t.presets=[];t.personas=[];
  for(const b of t.books){restore(t,b.snap);assert.equal(compose(t),b.prompt)}
  restore(t,t.history[0]);assert.equal(compose(t),compose(s));
  t.draft=draw(t,"character")[0];assert.doesNotMatch(compose(t),/やや古風で品|旅の記者/);
});
test("手動プリセットと今回の夢主、固定、次回の自動復帰",()=>{
  const s=seriesSetup();
  s.presets.push({id:"manual",name:"手動",auto:false,persona:"b",voice:"カスタム",voiceText:"手紙の文体"});
  s.draft.preset="manual";s.locks.character=true;
  assert.match(compose(s),/島の住人/);
  s.draft.personal={common:"今回の夢主",work:""};
  s.draft=draw(s,"mood")[0];
  assert.match(compose(s),/手紙の文体/);assert.match(compose(s),/今回の夢主/);
  assert.doesNotMatch(compose(s),/島の住人|旅の記者/);
  s.draft=draw(s)[0];
  assert.match(compose(s),/やや古風で品/);assert.doesNotMatch(compose(s),/手紙の文体/);
});
test("舞台・世界観・同順位の優先順、旧データと破損バックアップ",()=>{
  const s=seriesSetup(),p=s.presets[1];
  s.presets.push({...p,id:"last",voice:"映画的"},{...p,id:"stage",world:"modern",stage:s.stages[0].id,voice:"ライトノベル風"});
  assert.match(compose(s),/やや古風で品/);
  s.world="modern";assert.doesNotMatch(compose(s),/ライトノベル風/);
  s.stage=s.stages[0].id;assert.match(compose(s),/ライトノベル風/);
  for(const bad of [{id:"all"},{voice:"カスタム"},{work:""},{persona:"missing"},{style:1}]){
    const t=structuredClone(s);Object.assign(t.presets[1],bad);assert.throws(()=>validateImport(t));
  }
  const old=initial(),before=compose(old);delete old.presets;
  assert.equal(compose(validateImport(old)),before);assert.deepEqual(old.presets,[]);
});

const bonds=new Function(source+'\nreturn {oldMeeting,meetingCrush,bondParts,bondText,bondConflict,bondChoices,clashes}')();
test("関係性の補足は恋心の有無・自覚・相手への認識を区別し、文学的な文体でも自覚の時期を決めない",()=>{
  const s=initial();
  const note=relationship=>{
    s.draft.relationship=relationship;
    return compose(s).match(/【関係性の補足】\n([^\n]+)/)?.[1]||"";
  };
  for(const voice of ["文学的","文学的（現代語）"]){
    s.format.voice=voice;
    for(const rel of s.pools.relationship){
      s.draft.relationship=rel;
      const out=compose(s);
      assert.doesNotMatch(out,/物語の冒頭で、誰が誰に惹かれ|感情を自覚するまで|【関係の推移】/);
      assert.ok(out.includes("【関係性】\n"+rel+"\n"));
    }
  }
  assert.match(note("まだ恋心はない"),/どちらにも恋心はない/);
  assert.match(note("恋愛感情を自覚する前の友人同士"),/恋と捉えていない/);
  assert.match(note("二人とも自分の恋心に気づいている"),/相手の気持ちをどこまで察しているか/);
  assert.match(note("夢主だけ恋心を自覚済み。キャラだけが夢主の好意に気づいている"),/自覚していない側にも.*相手の気持ちについての認識/);
  assert.match(note("キャラ側の片想い"),/指定された側だけ/);
  assert.match(note("手紙を交わしてきた二人が初めて会う。恋愛には発展しない友情"),/手紙だけ.*結末まで友人/);
  assert.equal(note("独自の出会い方"),"");
  s.format.voice="カスタム";s.format.voiceText="この回だけ、独白で。";
  assert.match(compose(s),/【文体・カスタム】\nこの回だけ、独白で。/);
});
test("好きと言い合う場面では双方の明言を禁じる条件だけを外す。固定、単独、3連、手入力を尊重",()=>{
  const s=initial(),reply="冗談で「好き」と言ったら、本気の「好き」が返ってくる";
  const deny=["どちらも好きとは言わない","好意をはっきり言葉にはしない"],one="夢主からは告白しない";
  const other="夢主が告白しようとするが、言葉に詰まる";
  assert.ok([reply,other].every(x=>s.pools.situation.includes(x)));
  assert.ok([...deny,one].every(x=>s.pools.extra.includes(x)));
  s.draft.situation=reply;
  for(const extra of [...deny,one,"キャラからは直接告白しない","言葉より仕草に好意が出る"]){
    assert.equal(bonds.clashes({...s.draft,extra}),deny.includes(extra),extra);
  }
  s.pools.extra=[...deny,one];s.locks.situation=true;
  assert.equal(draw(s,"extra")[0].extra,one);
  s.pools.extra=deny;
  assert.throws(()=>draw(s,"extra"),/固定や絞り込み/);
  s.pools.situation=[reply,other];s.draft.extra=deny[0];
  s.locks={extra:true};
  assert.equal(draw(s,"situation")[0].situation,other);
  s.locks={relationship:true,character:true};
  for(const d of draw(s,null,3))assert.equal(d.situation,other);
  s.pools.situation=[reply];
  assert.throws(()=>draw(s),/固定や絞り込み/);
  assert.ok(compose(s).includes("【シチュエーション】\n"+reply));
  assert.ok(compose(s).includes("【追加条件】\n"+deny[0]));
});
test("標準の関係性を軸ごとに分解し、矛盾なく編集できる",()=>{
  const s=initial();
  assert.ok(!s.pools.relationship.includes(bonds.oldMeeting));
  for(const x of s.pools.relationship){
    const p=bonds.bondParts(x);
    assert.ok(p,x);assert.equal(bonds.bondConflict(p),false,x);
    assert.deepEqual(bonds.bondParts(bonds.bondText(p)),p);
  }
  assert.deepEqual(bonds.bondParts("喧嘩中の恋人"),{dating:"恋人同士",state:"喧嘩中"});
  assert.equal(bonds.bondParts("二人だけの設定。秘密の過去"),null);
  assert.ok(bonds.bondConflict({time:"初対面",aware:"主人公だけ恋心を自覚済み"}));
  assert.ok(bonds.bondConflict({time:"手紙を交わしてきた二人が初めて会う",state:"年に一度だけ会う二人"}));
});
test("初対面では以前の認知と当日の変化を区別し、過去の共有体験・キスを自動で足さない",()=>{
  const s=initial();s.draft.relationship="初対面";s.draft.bondPins=["time"];
  for(const [state,note] of [["","共有の思い出"],["夢主は以前から相手に憧れていた","以前から知っていた範囲"],["その日、夢主は恋に落ちる","その日の出来事"]]){
    s.draft.relationship=bonds.bondText({time:"初対面",state});
    assert.ok(compose(s).includes(note));
  }
  for(let i=0;i<60;i++)for(const d of draw(s,null,3)){
    assert.match(d.relationship,/初対面/);assert.doesNotMatch(d.relationship,/自覚済み|片想い/);
    assert.doesNotMatch(d.extra,/キス/);assert.doesNotMatch(d.situation,/仲直り|久しぶり|再会|オンラインで仲良く/);
  }
});
test("自覚と認識を独立して保持し、個別と3連で固定を尊重。履歴・バックアップを復元",()=>{
  const s=initial();
  const p={time:"幼なじみ",aware:"主人公だけ恋心を自覚済み",read:"キャラだけが夢主の好意に気づいている"};
  assert.ok(!bonds.bondConflict(p));
  s.draft.relationship=bonds.bondText(p);s.draft.bondPins=["time","aware"];
  const expected=compose(s);assert.ok(expected.includes(p.read)&&expected.includes(p.aware));
  assert.ok(bonds.bondChoices(s,p,"read").length);
  s.history.unshift(snapshot(s));
  for(const d of [...draw(s,"relationship"),...draw(s,null,3)]){
    const parts=bonds.bondParts(d.relationship);
    assert.equal(parts.time,p.time);assert.equal(parts.aware,p.aware);
  }
  s.draft=draw(s)[0];const t=validateImport(JSON.parse(JSON.stringify(s)));
  restore(t,t.history[0]);assert.deepEqual(t.draft.bondPins,["time","aware"]);assert.equal(compose(t),expected);
  t.draft.bondPins=["invalid"];assert.throws(()=>validateImport(t));
});
test("旧候補だけを差し替え、お休み・自由文・本棚・関係全体の固定を維持",()=>{
  const s=initial();delete s.bondRevision;
  s.pools.relationship=[bonds.oldMeeting,"自由文の二人"];
  s.prefs.relationship={[bonds.oldMeeting]:"rest"};s.draft.relationship=bonds.oldMeeting;
  s.books.push({id:"b",name:"保存",body:"",prompt:"当時の文章",snap:snapshot(s)});
  const locked=structuredClone(s);locked.locks.relationship=true;
  validateImport(s);validateImport(s);
  assert.equal(s.draft.relationship,bonds.meetingCrush);
  assert.equal(s.books[0].snap.draft.relationship,bonds.oldMeeting);
  assert.equal(s.books[0].prompt,"当時の文章");
  assert.deepEqual(candidates(s,"relationship"),["自由文の二人"]);
  assert.equal(draw(s,"relationship")[0].relationship,"自由文の二人");
  assert.equal(draw(validate(locked))[0].relationship,"初対面 ＋ 夢主だけ恋心を自覚済み");
  assert.match(compose(locked),/物語中の変化/);
});
test("通常・3連・個別は候補をそのまま1件だけ使い、プロンプトにも属性を足さない",()=>{
  const s=initial();
  const list=["友達の友達","立場は違うが互いの能力を認めている二人","新婚"];
  s.pools.relationship=list;
  for(const d of [draw(s)[0],...draw(s,null,3),draw(s,"relationship")[0]]){
    assert.ok(list.includes(d.relationship));
    assert.equal(compose({...s,draft:d}).split("【関係性】\n")[1].split("\n")[0],d.relationship);
  }
  s.pools.relationship=["喧嘩中の恋人"];
  assert.equal(draw(s,"relationship")[0].relationship,"喧嘩中の恋人");
});
test("部分固定の自動抽選は追加1軸まで。友達の友達と新婚は手動でのみ併用",()=>{
  const s=initial();
  for(const [k,x,other] of [["role","友達の友達","新婚"],["dating","新婚","友達の友達"]]){
    s.draft.relationship=x;s.draft.bondPins=[k];
    const p=bonds.bondParts(x);
    assert.ok(!bonds.bondChoices(s,p,k==="role"?"dating":"role").includes(other));
    s.pools.relationship=[other,"同僚 ＋ 軽口を言い合える","秘密を共有している二人"];
    for(const d of draw(s,null,3)){
      assert.equal(bonds.bondParts(d.relationship)[k],x);
      assert.ok(!d.relationship.includes(other));
      assert.ok(Object.keys(bonds.bondParts(d.relationship)).length<=2);
    }
  }
  s.draft.relationship="友達の友達。新婚";s.locks.relationship=true;
  assert.equal(draw(s)[0].relationship,s.draft.relationship);
});

const wording=new Function(source+'\nreturn {wordingChanges,twistChanges,category,motifs,lives,turns,frames}')();
test("標準候補の呼称・動作主・絞り込みとコピー内容",()=>{
  const s=initial();
  for(const [k,list] of Object.entries(s.pools)){
    assert.equal(new Set(list).size,list.length);
    assert.doesNotMatch(list.join("\n"),/主人公|\(\?:/);
    for(const [old,next] of Object.entries(wording.wordingChanges[k])){
      assert.ok(list.includes(next)&&!list.includes(old),next);
      assert.equal(wording.category(k,old),wording.category(k,next),next);
    }
  }
  for(const [k,x] of [
    ["situation","仕事で失敗した夢主を、キャラがさりげなくフォローする"],
    ["situation","暑さで倒れかけた夢主をキャラが介抱する"],
    ["situation","酔った夢主をキャラが家まで送る"],
    ["extra","キャラが夢主を膝の上に乗せて抱きしめる"]
  ]){
    assert.ok(s.pools[k].includes(x));
    s.draft[k]=x;
    assert.ok(compose(s).includes("\n"+x+"\n"));
  }
  const twists=[...wording.motifs.flatMap(x=>x[1]),...wording.lives,...wording.turns,...wording.frames];
  assert.equal(new Set(twists).size,twists.length);
  for(const [old,next] of wording.twistChanges)assert.ok(twists.includes(next)&&!twists.includes(old));
});
test("旧版の文言だけ更新し、好み・固定・自由文・保存済みの原文を保持",()=>{
  const s=initial();delete s.wordingRevision;
  const old="仕事で失敗した主人公をさりげなくフォローされる";
  const next="仕事で失敗した夢主を、キャラがさりげなくフォローする";
  const own=old+"（自作）",rest="暑さで倒れかけた主人公を介抱される";
  s.pools.situation=[own,old,next,rest];
  s.prefs.situation={[old]:"fav",[rest]:"rest"};
  s.draft.situation=old;s.locks.situation=true;
  s.draft.relationship="幼なじみ。主人公だけ恋心を自覚済み";s.draft.bondPins=["aware"];
  s.draft.free=old;s.draft.sub=own;
  s.draft.twist="二人とも、相手の方がずっと恋愛慣れしているつもりでいる。";
  s.history.push(snapshot(s));s.books.push({id:"book",name:"保存",body:"",prompt:old,snap:snapshot(s)});
  const t=validateImport(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(t.pools.situation,[own,next,"暑さで倒れかけた夢主をキャラが介抱する"]);
  assert.deepEqual(candidates(t,"situation"),[own,next]);
  assert.deepEqual(t.prefs.situation,{[next]:"fav","暑さで倒れかけた夢主をキャラが介抱する":"rest"});
  assert.equal(t.draft.situation,next);assert.ok(t.locks.situation);
  assert.equal(bonds.bondParts(t.draft.relationship).aware,"夢主だけ恋心を自覚済み");
  assert.deepEqual(t.draft.bondPins,["aware"]);
  assert.equal(t.draft.free,old);assert.equal(t.draft.sub,own);
  assert.match(t.draft.twist,/恋愛に慣れていると思い込んでいる/);
  assert.equal(t.books[0].prompt,old);
  for(const snap of [t.history[0],t.books[0].snap]){
    restore(t,snap);
    assert.equal(t.draft.situation,next);assert.equal(snap.draft.situation,old);
  }
  t.draft.situation=old;t.pools.situation=[old];t.history.push(snapshot(t));
  validateImport(t);restore(t,t.history.at(-1));
  assert.equal(t.draft.situation,old);assert.deepEqual(t.pools.situation,[old]);
});
test("旧プロフィールと複合関係の呼称を統一し、表示と復元で保存原文を変えない",()=>{
  const {legacyHero,reusableDraft}=new Function(source+'\nreturn {legacyHero,reusableDraft}')();
  const s=initial();s.wordingRevision=1;s.hero=legacyHero;
  const old="幼なじみ。主人公側の片想い",next="幼なじみ。夢主側の片想い";
  s.pools.relationship=[old,"主人公は物語の語り手"];
  s.prefs.relationship={[old]:"fav"};
  s.draft.relationship=old;s.locks.relationship=true;
  const snap=snapshot(s);s.history.push(snap);
  validateImport(s);
  assert.equal(s.hero,SEED.hero);
  assert.equal(s.draft.relationship,next);assert.equal(s.locks.relationship,true);
  assert.deepEqual(s.pools.relationship,[next,"主人公は物語の語り手"]);
  assert.equal(s.prefs.relationship[next],"fav");
  assert.equal(reusableDraft(snap).relationship,next);
  restore(s,snap);assert.doesNotMatch(compose(s),/主人公/);
  assert.equal(snap.draft.relationship,old);assert.equal(snap.profile.common,legacyHero);
  s.wordingRevision=1;s.hero=legacyHero+"追記";s.draft.personal={common:"主人公は私",work:""};
  validate(s);assert.equal(s.hero,legacyHero+"追記");assert.match(compose(s),/主人公は私/);
});
test("夢主と原作主人公を区別し、部とタグの検索キーを維持",()=>{
  const s=initial(),c=s.cast.find(x=>x.series==="主人公"&&!x.archived);
  s.draft.character=c.id;s.filter.series="主人公";
  assert.ok(candidates(s,"character").includes(c.id));
  assert.match(compose(s),/【部・シリーズ】\n原作主人公/);
  s.filter.series="";s.filter.tag="主人公";
  assert.ok(candidates(s,"character").length);
  assert.doesNotMatch(compose(s).replaceAll("原作主人公",""),/主人公/);
});

const events=new Function(source+';return {previousPools,encounterGroups,additions,localTradition,sceneWeight,region,stockSetting,friendship,encounterInfo}')();
test("既存の標準リストだけに一度追加し、独自候補・お休み・本棚を維持",()=>{
  const s=initial();delete s.encounterRevision;
  s.pools=events.previousPools();s.pools.mood.pop();s.pools.extra.push("私の指定");
  const before=structuredClone(s.pools);
  s.prefs.situation={[before.situation[0]]:"rest",[before.situation[1]]:"fav"};
  s.books=[{id:"book",name:"旧",body:"",prompt:"保存文",snap:snapshot(s)}];
  const original=structuredClone(s.books);
  validateImport(s);validateImport(s);
  assert.deepEqual(s.pools.situation,initial().pools.situation);
  assert.deepEqual(s.pools.relationship,initial().pools.relationship);
  assert.deepEqual(s.pools.mood,before.mood);assert.deepEqual(s.pools.extra,before.extra);
  assert.deepEqual(s.books,original);assert.equal(s.prefs.situation[before.situation[1]],"fav");
  assert.ok(!candidates(s,"situation").includes(before.situation[0]));
  s.pools.situation=before.situation;validate(s);assert.deepEqual(s.pools.situation,before.situation);
});
test("新しい場面は重複なく分類され、選択時の文字列をそのまま出力する",()=>{
  const s=initial();
  assert.equal(events.encounterGroups.flatMap(g=>g[2].trim().split("\n")).length,200);
  assert.equal(events.additions.situation.length,200);
  for(const x of events.additions.situation){
    assert.ok(x&&x.trim()===x&&!x.includes("*"),x);
    assert.equal(wording.category("situation",x),events.encounterInfo.get(x).categoryName);
    s.draft.situation=x;assert.ok(compose(s).includes("【シチュエーション】\n"+x+"\n"));
  }
});
test("原作の土地、舞台の上書き、未登録、制限なし、固定した行事",()=>{
  const s=initial(),part=n=>s.cast.find(c=>c.work==="ジョジョの奇妙な冒険"&&c.series===n+"部");
  const bean=s.pools.situation.find(x=>x.includes("節分の豆まき"));
  const weight=(x,c)=>events.sceneWeight(x,"","",events.region(s,c,""));
  assert.equal(weight(bean,part(5)),.12);assert.equal(weight(bean,part(4)),2);
  assert.equal(weight(bean,{work:"未登録"}),1);
  assert.equal(weight(s.pools.situation.find(x=>x.includes("レイ・デー")),part(9)),2);
  s.draft.character=part(5).id;s.draft.situation=bean;s.locks={character:true,situation:true};
  assert.match(compose(s),/風習と舞台/);
  for(const d of draw(s,null,3))assert.equal(d.situation,bean);
  s.world="modern";assert.doesNotMatch(compose(s),/風習と舞台/);
  s.world="unrestricted";assert.equal(weight(bean,part(5)),1);assert.doesNotMatch(compose(s),/風習と舞台/);
  s.stage="builtin-stage-taisho-romance";s.pools.situation=["スマホ","手紙"];
  assert.deepEqual(candidates(s,"situation"),["手紙"]);
  s.stages.find(t=>t.id===s.stage).body="自由な舞台";
  assert.deepEqual(candidates(s,"situation"),s.pools.situation);
});
test("好意の向きを絞ったときは関係性も合わせ、矛盾する固定を勝手に外さない",()=>{
  const s=initial();
  for(const [who,other] of [["夢主","キャラ"],["キャラ","夢主"]]){
    s.filter.categories.situation=who+"からの好意";
    s.pools.relationship=[other+"側の片想い",who+"側の片想い","初対面",events.friendship];
    for(const d of draw(s,null,3)){
      assert.equal(d.relationship,who+"側の片想い");
      assert.equal(wording.category("situation",d.situation),s.filter.categories.situation);
    }
    s.locks.relationship=true;s.draft.relationship=other+"側の片想い";
    assert.throws(()=>draw(s,"situation"),/固定や絞り込み/);
    assert.equal(s.draft.relationship,other+"側の片想い");s.locks={};
  }
});
test("友情を最後まで保ち、初対面・短い付き合いに長年の思い出を足さない",()=>{
  const s=initial();s.draft.relationship=events.friendship;s.locks.relationship=true;
  assert.match(compose(s),/結末まで友人/);
  for(let i=0;i<20;i++)for(const d of draw(s,null,3)){
    assert.doesNotMatch(d.situation+d.mood+d.extra,/キス|初デート|恋人として|告白しよう|色気/);
  }
  for(const x of events.additions.situation){
    const {tag,prior}=events.encounterInfo.get(x);
    if(tag==="past"||tag==="known"||tag==="couple"||prior)
      assert.ok(bonds.clashes({...s.draft,relationship:"初対面",situation:x}),x);
    if(tag==="past")assert.ok(bonds.clashes({...s.draft,relationship:"知り合ったばかりの二人",situation:x}),x);
  }
});

const {profiles,comparePersona,commonBlocks,profileText,splitBlock,withBlocks,readBackup}=
  new Function(source+"\nreturn {profiles,comparePersona,commonBlocks,profileText,splitBlock,withBlocks,readBackup}")();
function inheritance(){
  const s=withBlocks(initial(),[
    {id:"age",title:"管理用の見出し",body:"27歳。"},
    {id:"hobby",title:"趣味",body:"旅が好き。"},
    {id:"scent",title:"香水",body:"両肩に香水。"}
  ]);
  const p={id:"one",name:"大学生",auto:false,work:"",series:"",char:"",world:"",stage:"",
    mode:"inherit",body:"在学中。",includeWork:false,overrides:{age:{action:"replace",body:"21歳。"},scent:{action:"exclude"}}};
  s.byWork[findChar(s).work]="作品の経歴。";
  s.personas=[p];s.defaultPersona=p.id;
  return s;
}
test("継承・置換・除外・追加と作品別の切替。管理用見出しや元の値を出力しない",()=>{
  const s=inheritance(),p=s.personas[0];
  assert.deepEqual(profiles(s),{common:"21歳。\n旅が好き。\n在学中。",work:"",label:"大学生"});
  assert.doesNotMatch(compose(s),/管理用の見出し|27歳。|両肩に香水。|作品の経歴。/);
  p.includeWork=true;
  assert.match(compose(s),/作品の経歴。/);
  s.heroBlocks[0].body="28歳。";s.heroBlocks[1].body="散歩が好き。";s.heroBlocks[2].title="習慣";
  s.heroBlocks.reverse();s.heroBlocks.push({id:"voice",title:"",body:"澄んだ声。"});
  assert.equal(profiles(s).common,"散歩が好き。\n21歳。\n澄んだ声。\n在学中。");
  delete p.overrides.age;
  assert.match(profiles(s).common,/28歳。/);
  p.overrides={};p.body="";assert.equal(profiles(s).common,profileText(s.heroBlocks));
  for(const b of s.heroBlocks)p.overrides[b.id]={action:"exclude"};
  p.includeWork=false;
  assert.equal(profiles(s).common,"");
  assert.doesNotMatch(compose(s),/【夢主設定/);
  assert.deepEqual(profiles(validateImport(structuredClone(s))),profiles(s));
});
test("既存v1は独立で読み込み、比較とv2往復でも本棚・履歴・確定済み設定は不変",()=>{
  const s=initial(),hero="仮名\n共通の年齢\n共通の趣味",text="別名\n別の出身\n共通の年齢\n共通の趣味";
  s.hero=hero;delete s.profileRevision;
  s.personas=[{id:"a",name:"独立",auto:false,work:"",char:"",world:"",stage:"",body:text}];s.defaultPersona="a";
  s.history=[snapshot(s)];
  s.books=[{id:"b",name:"本",body:"小説",prompt:"直接編集した全文",snap:snapshot(s)}];
  const original=structuredClone(s),prompt=compose(s),schema="yume-gacha.starlit";
  const old=readBackup({schema,version:1,data:s});
  assert.equal(old.personas[0].mode,"standalone");
  assert.equal(compose(old),prompt);
  const proposal=comparePersona(old,text);
  assert.deepEqual(proposal.overrides,{common:{action:"replace",body:"別名\n別の出身"}});
  const next=withBlocks(old,proposal.blocks);
  assert.equal(profileText(next.heroBlocks),hero);
  Object.assign(next.personas[0],{mode:"inherit",body:proposal.body,overrides:proposal.overrides,includeWork:false});
  const after=readBackup(JSON.parse(JSON.stringify({schema,version:2,data:next})));
  assert.equal(compose(after),prompt);
  after.heroBlocks[1].body="新しい年齢";
  assert.match(compose(after),/新しい年齢/);
  for(const snap of [after.history[0],after.books[0].snap]){
    restore(after,snap);
    assert.equal(compose(after),prompt);
    assert.equal(profiles(after).common,text);
  }
  assert.deepEqual(after.history,original.history);
  assert.deepEqual(after.books,original.books);
});
test("比較候補は全文一致時のみ。重複・曖昧な差分・参照済み項目の自動分割を避ける",()=>{
  const s=initial();s.hero="A\nB\nC";
  assert.equal(comparePersona(s,"X\nY\nC"),null);
  assert.equal(comparePersona(s,"X\nB\nB\nC"),null);
  assert.equal(comparePersona(s,"X\nＱ\nＣ"),null);
  assert.equal(comparePersona(s,"A\nB\nC\nD").body,"D");
  s.personas=[{mode:"inherit",overrides:{common:{action:"exclude"}}}];
  assert.equal(comparePersona(s,"X\nB\nC"),null);
  const block=commonBlocks(s)[0];
  for(const body of ["A\nB","A\n\nB\n\nC\n","日本語\n<>&\n文字列","\n冒頭\n終わり"]){
    assert.equal(profileText(splitBlock({...block,body})),body);
  }
});
test("破損した差分、重複ID、未知の版を読込前に拒否",()=>{
  const schema="yume-gacha.starlit";
  for(const bad of [
    s=>s.profileRevision=3,s=>s.heroBlocks.push({...s.heroBlocks[0]}),s=>s.heroBlocks=[],
    s=>s.heroBlocks[0].id="__proto__",s=>s.heroBlocks[0].body=0,s=>s.hero="二重の正本",
    (s,p)=>p.mode="unknown",(s,p)=>p.includeWork="true",(s,p)=>p.overrides.missing={action:"exclude"},
    (s,p)=>p.overrides.age.action="hide",(s,p)=>p.overrides.age.body=" ",(s,p)=>p.overrides.scent.body="残り"
  ]){
    const s=inheritance();bad(s,s.personas[0]);
    assert.throws(()=>readBackup({schema,version:2,data:s}));
  }
  assert.throws(()=>readBackup({schema,version:3,data:initial()}));
});
test("冒頭は変更・除外後の共通設定より前。作品別の分離と保存時の設定を維持",()=>{
  const s=inheritance(),p=s.personas[0],schema="yume-gacha.starlit";
  s.profileRevision=3;p.intro="港町出身。";p.includeWork=true;
  const expected="港町出身。\n21歳。\n旅が好き。\n在学中。";
  assert.deepEqual(profiles(s),{common:expected,work:"作品の経歴。",label:p.name});
  assert.ok(compose(s).includes("【夢主設定・人物資料】\n"+expected+"\n\n【作品別の夢主設定"));
  const snap=snapshot(s);
  s.heroBlocks[1].body="新しい趣味。";p.intro="新しい名前。";
  assert.equal(profiles(s).common,"新しい名前。\n21歳。\n新しい趣味。\n在学中。");
  restore(s,snap);assert.equal(profiles(s).common,expected);
  for(const bad of [x=>x.personas[0].intro=123,x=>x.profileRevision=4,x=>{
    const y=x.personas[0];delete y.includeWork;delete y.overrides;y.mode="standalone";
  }]){
    const data=structuredClone(s);bad(data);
    assert.throws(()=>readBackup({schema,version:3,data}));
  }
  for(const version of [1,2])assert.throws(()=>readBackup({schema,version,data:s}));
});
test("3連の候補別に作品別設定を解決し、今回の夢主とプリセットの優先順を保つ",()=>{
  const s=inheritance(),ids=s.cast.filter(c=>!c.archived).filter((c,i,a)=>a.findIndex(x=>x.work===c.work)===i).slice(0,3).map(c=>c.id);
  s.cast.forEach(c=>{c.archived=!ids.includes(c.id);s.byWork[c.work]="作品 "+c.work});
  s.personas[0].includeWork=true;
  s.defaultPersona="";
  s.presets=[{id:"linked",name:"指定",auto:false,persona:"one"}];
  s.draft.preset="linked";
  assert.match(profiles(s).common,/21歳。/);
  s.draft.personal={common:"今回の全文",work:""};
  assert.equal(profiles(s).common,"今回の全文");
  s.defaultPersona="one";delete s.draft.personal;
  const group=draw(s,null,3);assert.equal(group.length,3);
  for(const d of group){
    const snap=snapshot(s,d);
    assert.equal(snap.profile.work,"作品 "+snap.character.work);
    assert.equal(snap.profile.common,"21歳。\n旅が好き。\n在学中。");
  }
});

test("役割が決まっている候補は夢主・キャラと明記し、どちらでも成立する相手は残す",()=>{
  const s=initial();
  const {bondGroups,roleExtras,roleTwists}=new Function(source+";return {bondGroups,roleExtras,roleTwists}")();
  const twists=[...wording.motifs.flatMap(x=>x[1]),...wording.lives,...wording.turns,...wording.frames];
  for(const x of [...Object.values(s.pools).flat(),...Object.values(bondGroups).flat(),...twists]){
    assert.doesNotMatch(x,/主人公/);
    if(/夢主|キャラ/.test(x))assert.doesNotMatch(x.replaceAll("相談相手","相談先"),/相手/,x);
  }
  for(const x of ["夢主は以前からキャラに憧れていた","キャラは以前から夢主に憧れていた",
    "夢主だけがキャラを知っていた","キャラだけが夢主を知っていた"]){
    assert.ok(bondGroups.state.includes(x));
    s.draft.relationship="初対面。"+x;
    assert.ok(candidates(s,"relationship").includes(s.draft.relationship));
    assert.ok(compose(s).includes("【関係性】\n"+s.draft.relationship+"\n"));
  }
  assert.ok(s.pools.relationship.includes("二人とも相手の好意に気づいていない"));
  assert.ok(s.pools.situation.includes("とっさに相手の手を取る"));
  const fitsTurn=new Function(source+";return fitsTurn")();
  assert.equal(fitsTurn(s.draft,"いつもキャラに任せていたことを、今日だけは夢主が自分で決める。"),false);
  for(const [old,next] of roleExtras){
    assert.ok(s.pools.extra.includes(next)&&!s.pools.extra.includes(old));
    assert.equal(wording.category("extra",old),wording.category("extra",next));
  }
  for(const [old,next] of roleTwists)assert.ok(twists.includes(next)&&!twists.includes(old));
  assert.ok(bonds.clashes({...s.draft,relationship:events.friendship,extra:"何気ない気遣いの積み重ねから、夢主がキャラの好意に気づく"}));
});
test("旧表記の部分固定・★・お休みを引き継ぎ、自由文と本棚・履歴の原文は保持",()=>{
  const s=initial();s.wordingRevision=2;
  const old="初対面。夢主は以前から相手に憧れていた",next="初対面。夢主は以前からキャラに憧れていた";
  const own=old+"（自作）",extra="キャラが相手の分まで喜んでから我に返る",updated="キャラが夢主の分まで喜んでから我に返る";
  s.pools.relationship=[old,own,next,"友人同士 ＋ 夢主だけが相手の好意に気づいている"];
  s.pools.extra=[extra,extra+"！"];
  s.prefs.relationship={[old]:"fav"};s.prefs.extra={[extra]:"rest"};
  Object.assign(s.draft,{relationship:old,bondPins:["state"],free:own,extra,twist:"夢主の視線を追った相手が、まるで見当違いの気遣いをする。それが妙に嬉しい。"});
  s.locks.relationship=true;s.hero=own;
  const stage=s.stages.find(x=>x.id==="builtin-stage-near-future");
  stage.body=stage.body.replace("夢主やキャラ","夢主や相手");
  const custom=s.stages.find(x=>x.id==="builtin-stage-ayakashi");
  custom.body=custom.body.replace("生贄、キャラ","生贄、相手")+"追記";
  s.history.push(snapshot(s));s.books.push({id:"book",name:"旧",body:"",prompt:old,snap:snapshot(s)});
  const original=structuredClone(s);
  const t=validateImport(structuredClone(s));
  assert.deepEqual(t.pools.relationship,[next,own,"友人同士 ＋ 夢主だけがキャラの好意に気づいている"]);
  assert.deepEqual(t.pools.extra,[updated,extra+"！"]);
  assert.deepEqual(t.prefs.relationship,{[next]:"fav"});assert.deepEqual(t.prefs.extra,{[updated]:"rest"});
  assert.equal(t.draft.relationship,next);assert.equal(t.draft.extra,updated);
  assert.deepEqual(t.draft.bondPins,["state"]);assert.ok(t.locks.relationship);
  assert.equal(t.draft.free,own);assert.equal(t.hero,own);
  assert.match(t.stages.find(x=>x.id===stage.id).body,/夢主やキャラ/);
  assert.equal(t.stages.find(x=>x.id===custom.id).body,custom.body);
  for(const snap of [t.history[0],t.books[0].snap]){
    restore(t,snap);assert.equal(t.draft.relationship,next);assert.equal(t.draft.extra,updated);
    assert.match(t.draft.twist,/夢主の視線を追ったキャラ/);
  }
  assert.deepEqual(t.history,original.history);assert.deepEqual(t.books,original.books);
  t.draft.relationship=old;validate(t);assert.equal(t.draft.relationship,old);
});

const {planProfileSplit}=new Function(source+"\nreturn {planProfileSplit}")();
test("共通との比較で重複や逆順は推測せず、挿入・削除・空行を含む全文を保つ",()=>{
  for(const [base,local,linked] of [
    ["A\nB\nC","A\nX\nC",[0,2]],["A\nB\nC","A\nC",[0,2]],
    ["A\nB\nC","A\n新規\nB\nC",[1,2]],["A\nB\nC","前\nA\nB\nC",[1,2]],
    ["A\nB\nC","A\nB\nC\n後",[0,1]],["A\nB\nC","C\nB\nA",[]],
    ["A\nB\nB\nC","A\nB\nC",[0,3]],["A\nB\nC","A\nB\nB\nC",[0,2]],
    ["\nA\n\nB\nC\n","\nA\n\nB\nX\n",[0,1]],["A\nB\nC","A\nB\nC",[0,1,2]]
  ]){
    const plan={blocks:[{id:"old",title:"外見",body:base}],overrides:{old:{action:"replace",body:local}},personas:[]};
    const next=planProfileSplit(plan,0,"lines","");
    assert.equal(profileText(next.blocks),base);
    assert.equal(profileText(next.blocks,next.overrides),local);
    assert.deepEqual(next.blocks.flatMap((b,i)=>next.overrides[b.id]?[]:[i]),linked);
    assert.equal(next.blocks[0].id,"old");assert.equal(next.blocks[0].title,"外見");
  }
});
test("改行しない分割は新版のみ。壊れた区切り・未知のバージョンは拒否",()=>{
  const s=inheritance(),schema="yume-gacha.starlit";
  s.heroBlocks[1].inline=true;
  assert.throws(()=>readBackup({schema,version:2,data:s}));
  s.profileRevision=4;s.heroBlocks[1].inline="true";
  assert.throws(()=>readBackup({schema,version:4,data:s}));
  s.heroBlocks[1].inline=true;s.profileRevision=5;
  assert.throws(()=>readBackup({schema,version:5,data:s}));
});
test("別タブ更新後は古い画面のキューから上書きしない",async()=>{
  const db=storageFixture(),s=initial();
  await db.read();db.ready();
  await db.write(s);
  db.otherTab();
  s.wrap=true;
  const writes=[db.write(s),db.write(s)];
  await Promise.all(writes.map(w=>assert.rejects(w,/別のタブ/)));
  assert.deepEqual(db.writes,[false]);
  assert.equal((await db.read()).wrap,false);
});
test("旧版v4の欠落・重複を変換前に拒否し、異なる種類の同一IDは残す",()=>{
  const read=new Function(source+";return readBackup")();
  const novel={id:"one",body:"架空本文"},preset={id:"one",snapshot:{}};
  const load=data=>read({schema:"dream-gacha.full-backup",version:4,data:{characters:[initial().cast[0]],...data}});
  for(const invalid of [{},{novels:[{...novel,body:0}]},{novels:[novel,novel]},
    {novels:[{body:"空"}]},{novels:[],presets:[preset,preset]},{novels:[],presets:[{id:"one"}]}])
    assert.throws(()=>load(invalid),/旧版/);
  const state=load({novels:[novel],presets:[preset]});
  assert.deepEqual(state.books.map(b=>b.body),["","架空本文"]);
});
