// Exercise the actual dialog builders and action handlers without dependencies.
// This is a form fixture, not a browser. Clipboard, downloads and storage are doubles.
const {readFileSync}=require("node:fs");
const assert=require("node:assert/strict");
const {test}=require("node:test");
const source=["cast","seed","encounters","story","bonds","engine","twists","app"].map(k=>
  readFileSync(__dirname+"/../dist/"+k+".js","utf8")).join("\n");
const decode=x=>x.replace(/&#(\d+);/g,(_,n)=>String.fromCharCode(+n));
function fixture(confirm=()=>true){
  const elements=new Map(),messages=[],files=[],copies=[];
  const noop=()=>{};
  function make(key){
    const el={value:"",style:{},classList:{add:noop,remove:noop,toggle:noop},
      addEventListener(type,handler){
        const previous=this["on"+type];
        this["on"+type]=event=>{previous?.(event);handler(event)};
      },
      focus:noop,closest:()=>({}),setAttribute:noop,setSelectionRange:noop,querySelectorAll:()=>[],
      validity:{},showModal(){this.open=true},close(){this.open=false},
      set innerHTML(html){
        assert.equal(typeof html,"string",key+" must receive HTML");
        this.html=html;
        if(key==="#body")for(const k of controls)elements.delete(k);
        if(this.type==="select"){
          const items=[...html.matchAll(/<option value="([^"]*)"([^>]*)>/g)];
          this.value=decode((items.find(m=>m[2].includes("selected"))||items[0])?.[1]||"");
        }
        for(const [,tag,attrs,id,content] of html.matchAll(/<(input|select|textarea|div|p|small|details|summary)\b([^>]*?\bid="([^"]+)"[^>]*)>([^<]*)/g)){
          const field=make("#"+id);controls.add("#"+id);
          field.type=attrs.match(/type="([^"]+)"/)?.[1]||tag;
          field.checked=attrs.includes("checked");
          field.value=decode(tag==="textarea"?content.replace(/^\n/,""):attrs.match(/value="([^"]*)"/)?.[1]||"");
          if(tag==="select")field.innerHTML=html.split('id="'+id+'"')[1].split("</select>")[0];
        }
      },get innerHTML(){return this.html||""}};
    elements.set(key,el);return el;
  }
  const controls=new Set();
  for(const k of ["dialog","body","actions","toast","back","close","modalTitle","feedback","rows","world"])make("#"+k);
  const document={querySelector:k=>elements.get(k)||(k.startsWith("#")&&!k.includes(" ")?null:make(k)),querySelectorAll:()=>[],addEventListener:noop};
  const app=new Function("document","messages","files","copies","confirm","matchMedia",source.slice(0,source.lastIndexOf("const resizeRows="))+ `
    s=initial();loading=false;
    message=t=>messages.push(t);storeState=async data=>validateImport(copy(data||s));
    clipboard=t=>copies.push(t);download=(name,data)=>files.push({name,data});
    return {actions,failSave:()=>{storeState=async()=>{throw Error("保存失敗")}},state:()=>s,context:()=>context,compose:()=>compose(s),back:()=>route};
  `)(document,messages,files,copies,confirm,()=>({matches:true}));
  const field=k=>{const el=elements.get("#"+k);assert.ok(el,"missing #"+k);return el};
  const seen=new Set();
  async function act(name,v=""){
    seen.add(name);
    await app.actions[name](v,{disabled:false});
    if(field("dialog").open){
      assert.doesNotMatch(field("actions").innerHTML,/function |=>/);
      if(app.back())assert.equal(typeof app.back(),"function");
      for(const [,key] of (field("body").innerHTML+field("actions").innerHTML).matchAll(/data-act="([^"]+)"/g))
        assert.equal(typeof app.actions[key],"function",key);
    }
  }
  function set(k,v){
    const e=field(k);
    if(typeof v==="boolean")e.checked=v;else e.value=v;
    e.oninput?.();e.onchange?.();
  }
  return {...app,act,field,set,seen,files,copies};
}
test("手動で明言と非明言を重ねたときは該当する条件を案内し、原文のままコピーできる",async()=>{
  const f=fixture(),d=f.state().draft;
  d.situation="冗談で「好き」と言ったら、本気の「好き」が返ってくる";
  d.extra="どちらも好きとは言わない";
  await f.act("prompt");
  assert.match(f.field("body").innerHTML,/「好き」と言葉にするシチュエーションと、好意を言葉にしない追加条件/);
  await f.act("copy");
  assert.ok(f.copies.at(-1).includes(d.situation)&&f.copies.at(-1).includes(d.extra));
  assert.doesNotMatch(f.copies.at(-1),/そのまま使えます/);
});
test("全操作の呼び出し・画面遷移・変更の反映",async()=>{
  const f=fixture(),{act:a,field:el,set,compose}=f;
  const s=f.state(),footer=()=>el("actions").innerHTML;
  await a("menu");await a("settings");await a("personas");await a("editPersona");
  assert.match(footer(),/data-act="savePersona"/);await a("back");
  assert.equal(el("modalTitle").textContent,"夢主設定");
  await a("editPersona");await assert.rejects(a("savePersona"),/名前と設定/);
  await a("copyCommon");assert.equal(el("bio").value,s.hero);
  await a("compareCommon");assert.equal(el("profileMode").value,"inherit");
  set("action0","replace");await a("splitPersona","organize");assert.equal(el("action0").value,"");
  set("bio","別名");assert.match(el("introAction").innerHTML,/本文をすべて冒頭へ/);
  await a("moveIntro");assert.equal(el("bio").value,"");set("profileMode","standalone");
  assert.equal(el("bio").value,"別名\n"+s.hero);
  set("nickname","旅人");set("bio","南の島で暮らす");await a("savePersona");
  const id=s.personas[0].id;
  await a("useDefault",id);assert.match(compose(),/南の島/);
  await a("editPersona",id);assert.match(footer(),/clonePersona/);assert.match(footer(),/removePersona/);
  set("bio","北の島で暮らす");await a("savePersona",id);assert.match(compose(),/北の島/);
  await a("editPersona",id);await a("clonePersona",id);assert.doesNotMatch(footer(),/removePersona/);
  set("auto",true);await assert.rejects(a("savePersona"),/自動適用/);
  set("work","刀剣乱舞ONLINE");set("bio","自動適用テスト");await a("savePersona");
  assert.match(compose(),/自動適用テスト/);
  await a("standard");await a("changeBlock","expand:0");set("common","共通設定");await a("profileSave");
  await a("profile");set("once",id);await a("profileSave");assert.match(compose(),/北の島/);
  await a("profile");await a("profileReset");assert.match(compose(),/自動適用テスト/);
  await a("presets");await a("editPreset");set("persona",id);set("voice","文学的");await a("savePreset");
  const pid=s.presets[0].id;
  await a("editPreset",pid);await a("clonePreset",pid);set("voice","映画的");await a("savePreset");
  await a("oncePreset");await a("choosePreset",s.presets[1].id);assert.match(compose(),/映画的/);
  await a("removePreset",s.presets[1].id);await a("removePersona",id);assert.equal(s.presets[0].persona,"");
  await a("close");
  await a("writing");await a("oldBase");assert.match(el("base").value,/0\.2\.2/);
  await a("defaultBase");set("style","会話は控えめ");set("size","短め");await a("saveWriting");
  assert.match(compose(),/会話は控えめ/);
  await a("pools");await a("poolTab","mood");await a("poolReset");
  set("pool",el("pool").value+"\n特別な雰囲気\n特別な雰囲気");await a("savePool");
  assert.equal(s.pools.mood.filter(x=>x==="特別な雰囲気").length,1);
  await a("stages");set("stage","");set("title","テスト舞台");set("stageText","島の灯台");await a("saveStage");
  await a("world");set("stage",s.stages.at(-1).id);await a("setStage");assert.match(compose(),/島の灯台/);
  await a("world");await a("setWorld","canon");assert.doesNotMatch(compose(),/島の灯台/);
  await a("filters");set("work","刀剣乱舞ONLINE");await a("setFilters");await a("roll");
  assert.match(compose(),/刀剣乱舞ONLINE/);
  await a("filters");await a("resetFilters");
  await a("lock","character");const first=s.draft.character;
  await a("three");assert.equal(f.context().list.length,3);await a("useChoice","2");assert.equal(s.draft.character,first);
  const previous=s.draft.situation;
  await a("reroll","situation");assert.notEqual(s.draft.situation,previous);
  await a("history");await a("useChoice","0");assert.equal(s.draft.situation,previous);
  await a("pick","situation");await a("useText","雨宿りをしている");
  await a("pick","relationship");await a("clearBond");set("bond-time","幼なじみ");
  await a("pinBond","time");await a("rerollBond","role");await a("rollBond");
  await a("setValue","relationship");assert.match(s.draft.relationship,/幼なじみ/);
  for(const k of ["mood","extra","situation"]){
    await a("pick",k);await a("cat","");const x=s.pools[k][0];
    await a("prefer",x);assert.equal(s.prefs[k][x],"fav");await a("rest",x);assert.equal(s.prefs[k][x],"rest");
    await a("rest",x);await a("useText",x);assert.equal(s.draft[k],x);
  }
  await a("twist");await a("nextTwist");await a("useTwist",f.context().list[0]);assert.ok(compose().includes(s.draft.twist));
  await a("twist");await a("untwist");assert.ok(!s.draft.twist);
  await a("extra");set("free","ふたりの旅");await a("extraSave");assert.match(compose(),/ふたりの旅/);
  await a("extra");await a("clearExtra");await a("extraSave");assert.doesNotMatch(compose(),/ふたりの旅/);
  await a("manage");await a("more");await a("charTab","active");await a("editChar");
  set("charName","架空の人物");set("charWork","架空の作品");set("charHeight","170");await a("saveChar");
  const cid=s.cast[0].id;
  await a("fav",cid);assert.ok(s.cast[0].favorite);
  await a("archive",cid);assert.ok(s.cast[0].archived);
  await a("charTab","rest");set("query","架空の人物");await a("bulk");assert.equal(f.context().found.length,1);
  await a("batch","all");assert.ok(!s.cast[0].archived);
  await a("charTab","active");await a("editChar",cid);await a("charNotes",cid);await a("editNote");await a("insertCard");
  assert.match(el("memo").value,/基本情報/);set("memo","【基本情報】\n旅の途中");await a("saveNote");
  const nid=s.notes[0].id;
  await a("pick","character");await a("setChar",cid);assert.match(compose(),/旅の途中/);
  await a("notes");await a("noteToggle",nid);assert.doesNotMatch(compose(),/旅の途中/);
  await a("editNote",nid);await a("deleteNote",nid);assert.equal(s.notes.length,0);
  await a("pick","character");await a("random");assert.equal(s.locks.character,false);
  await a("prompt");set("wrap",true);set("model","gemini");await a("toCondition");
  set("result","直接編集");await a("copy");assert.equal(f.copies.at(-1),"直接編集");
  await a("rebuild");assert.equal(el("result").value,compose());
  await a("save");set("novel","仮題\n本文");await a("split");await a("saveBook");
  const bid=s.books[0].id;assert.equal(s.books[0].name,"仮題");assert.equal(s.books[0].body,"本文");
  await a("shelf");await a("bookTab","story");await a("read",bid);await a("copyBook",bid);
  assert.equal(f.copies.at(-1),s.books[0].prompt);
  await a("exportBook",bid);assert.match(f.files.at(-1).data,/仮題/);
  await a("save",bid);set("memo","変更");await a("saveBook",bid);assert.equal(s.books[0].memo,"変更");
  await a("useBook",bid);assert.equal(s.draft.character,cid);
  await a("backup");await a("export");const json=f.files.at(-1).data;
  await a("deleteBook",bid);assert.equal(s.books.length,0);
  await a("backup");const file=el("file");
  file.files=[{text:async()=>json}];await file.onchange({target:file});assert.match(footer(),/data-act="import"/);
  await a("import");assert.equal(f.state().books[0].memo,"変更");
  assert.deepEqual(Object.keys(f.actions).filter(key=>!f.seen.has(key)),[]);
  console.log(f.seen.size+" actions");
});

test("バックアップ名は端末の現地日時を秒まで含み、日付をまたいでも内容は変わらない",async t=>{
  const f=fixture();
  t.mock.timers.enable({apis:["Date"],now:new Date(2026,11,31,23,59,59).getTime()});
  await f.act("backup");await f.act("export");
  t.mock.timers.tick(1000);await f.act("export");
  t.mock.timers.tick(1000);await f.act("export");
  assert.deepEqual(f.files.map(file=>file.name),[
    "yume-gacha-2026-12-31_23-59-59.json",
    "yume-gacha-2027-01-01_00-00-00.json",
    "yume-gacha-2027-01-01_00-00-01.json"
  ]);
  assert.ok(f.files.every(file=>file.data===f.files[0].data));
});

test("夢主の保存に失敗しても再入力は不要で、未保存のデータを一覧に加えない",async()=>{
  const f=fixture();
  await f.act("personas");await f.act("editPersona");
  f.set("nickname","仮名");f.set("bio","入力した設定");
  f.failSave();await assert.rejects(f.act("savePersona"),/保存失敗/);
  assert.equal(f.field("bio").value,"入力した設定");
  assert.equal(f.field("dialog").inert,false);
  assert.equal(f.state().personas.length,0);
  assert.match(f.field("actions").innerHTML,/savePersona/);
});

test("共通からコピーは夢主本文のみ。キャンセル・編集・独立保存・プリセット反映",async()=>{
  let accept=false,asked=0;
  const f=fixture(()=>{asked++;return accept}),s=f.state();
  s.hero="共通の一行目\n身長160cm";s.byWork["刀剣乱舞ONLINE"]="作品別のみ";
  await f.act("editPersona");assert.match(f.field("body").innerHTML,/共通からコピー/);
  f.set("nickname","派生");f.set("auto",true);f.set("work","刀剣乱舞ONLINE");
  await f.act("copyCommon");assert.equal(f.field("bio").value,s.hero);assert.equal(asked,0);
  f.set("bio","書きかけ");await f.act("copyCommon");assert.equal(f.field("bio").value,"書きかけ");
  accept=true;await f.act("copyCommon");assert.equal(asked,2);
  f.set("bio",f.field("bio").value.replace("160","165"));await f.act("savePersona");
  const p=s.personas[0];assert.equal(p.name,"派生");assert.equal(p.work,"刀剣乱舞ONLINE");assert.ok(p.auto);
  assert.match(s.hero,/160cm/);s.hero="新しい共通設定";
  await f.act("editPersona",p.id);await f.act("copyCommon");
  assert.equal(f.field("bio").value,s.hero);assert.match(p.body,/165cm/);
  await f.act("back");await f.act("editPreset");f.set("persona",p.id);await f.act("savePreset");
  await f.act("choosePreset",s.presets[0].id);
  assert.equal(f.compose().split("共通の一行目\n身長165cm").length,2);
  assert.doesNotMatch(f.compose(),/新しい共通設定|作品別のみ/);
  s.hero="";await f.act("editPersona");assert.doesNotMatch(f.field("body").innerHTML,/共通からコピー/);
});

test("好意のカテゴリーを指定して3連・引き直し・候補一覧・確認へ進む",async()=>{
  const f=fixture(),s=f.state(),a=f.act;
  await a("filters");
  assert.match(f.field("situation").innerHTML,/夢主からの好意/);
  f.set("situation","夢主からの好意");
  await a("setFilters");await a("three");
  assert.equal(f.context().list.length,3);
  await a("useChoice","0");
  const old=s.draft.situation;
  await a("reroll","situation");assert.notEqual(s.draft.situation,old);
  await a("pick","situation");
  assert.equal(f.context().cat,"夢主からの好意");
  assert.equal(f.field("list").innerHTML.match(/class="listrow"/g).length,12);
  assert.ok(f.field("list").innerHTML.includes(s.draft.situation));
  await a("useText",old);await a("prompt");
  assert.ok(f.compose().includes(old));
});

test("共通項目を分割・並べ替え、差分と作品別のプレビュー、複製、今回のみ、独立に戻す",async()=>{
  const f=fixture(),{act,set,field,state}=f,s=state();
  await act("standard");set("common","27歳\n旅が好き\n香水");
  set("personal","作品別");await act("changeBlock","split:0");
  set("heading0","年齢");await act("changeBlock","add");
  set("common3","読書");await act("changeBlock","up:3");await act("changeBlock","down:2");
  await act("changeBlock","remove:3");await act("profileSave");
  assert.equal(s.heroBlocks.length,3);
  await act("editPersona");set("nickname","別世界");
  set("profileMode","inherit");set("includeWork",true);
  set("action0","replace");set("changed0","");
  await assert.rejects(act("savePersona"),/使用しない/);
  set("changed0","21歳");set("action2","exclude");
  assert.equal(field("previewText").textContent,"21歳\n旅が好き\n\n作品別");
  await act("savePersona");const id=s.personas[0].id;
  await act("useDefault",id);
  assert.match(f.compose(),/21歳\n旅が好き/);assert.doesNotMatch(f.compose(),/27歳|香水/);
  await act("standard");
  await assert.rejects(act("changeBlock","remove:0"),/別世界/);
  await assert.rejects(act("changeBlock","split:2"),/別世界/);
  set("common1","花が好き");await act("changeBlock","up:1");await act("profileSave");
  assert.match(f.compose(),/花が好き\n21歳/);
  await act("profile");set("once",id);
  assert.equal(field("common").value,"花が好き\n21歳");
  assert.equal(field("personal").value,"作品別");
  await act("profileSave");s.heroBlocks[0].body="新しい共通";
  await act("personas");assert.match(field("body").innerHTML,/今回の夢主設定を固定中/);
  assert.match(f.compose(),/花が好き/);await act("profileReset");assert.match(f.compose(),/新しい共通/);
  await act("editPersona",id);await act("clonePersona",id);await act("savePersona");
  assert.deepEqual(s.personas[0].overrides,s.personas[1].overrides);
  assert.notEqual(s.personas[0].id,s.personas[1].id);
  await act("editPersona",id);set("profileMode","standalone");
  assert.equal(field("bio").value,"新しい共通\n21歳\n\n作品別");
  await act("savePersona",id);
  assert.equal(s.personas[0].overrides,undefined);
  s.heroBlocks[0].body="別の内容";assert.match(f.compose(),/新しい共通/);
});
test("比較のキャンセルと保存失敗はいずれも共通の分割と差分を確定しない",async()=>{
  const f=fixture(),{act,set,field}=f,s=f.state();
  s.hero="共通名\n趣味\n癖";
  await act("editPersona");set("nickname","海外");set("bio","別名\n出身地\n趣味\n癖");
  await act("savePersona");
  const before=structuredClone(s),id=s.personas[0].id;
  await act("editPersona",id);await act("compareCommon");
  assert.equal(field("previewText").textContent,s.personas[0].body);
  await act("back");assert.deepEqual(s,before);
  await act("editPersona",id);await act("compareCommon");
  f.failSave();await assert.rejects(act("savePersona",id),/保存失敗/);
  assert.deepEqual(s,before);assert.equal(field("changed0").value,"別名\n出身地");
  assert.equal(field("dialog").inert,false);
});
test("共通の保存失敗時にも編集内容を維持し、他の作品の入力を失わない",async()=>{
  const f=fixture(),{act,set,field}=f,s=f.state(),before=structuredClone(s);
  await act("standard");const current=field("work").value;
  set("common","執筆中\n別の行");set("personal","作品1");set("work","別作品");set("personal","作品2");
  await act("changeBlock","split:0");set("work",current);
  assert.equal(field("personal").value,"作品1");
  f.failSave();await assert.rejects(act("profileSave"),/保存失敗/);
  assert.equal(field("common1").value,"別の行");assert.deepEqual(s,before);
});
test("追記と作品別をその場で確認し、今回の設定の保存失敗時に入力を失わない",async()=>{
  const f=fixture(),{act,set,field}=f,s=f.state();
  s.hero="共通の本文";
  await act("editPersona");set("nickname","追記");set("profileMode","inherit");
  set("bio","追加の設定");set("auto",true);set("work","刀剣乱舞ONLINE");
  s.byWork["刀剣乱舞ONLINE"]="作品固有の設定";set("includeWork",true);
  assert.equal(field("previewText").textContent,"共通の本文\n追加の設定\n\n作品固有の設定");
  set("includeWork",false);await act("savePersona");
  await act("profile");set("once",s.personas[0].id);set("common","一時的な編集");
  f.failSave();await assert.rejects(act("profileSave"),/保存失敗/);
  assert.equal(s.draft.personal,undefined);assert.equal(field("common").value,"一時的な編集");
});

test("継承中の最初の段落だけを移動・復元。保存まで元の本文と本棚を保持し、再読込・複製にも反映",async()=>{
  const f=fixture(),{act,set,field,compose}=f,s=f.state();
  const first="　架空の名前\n港町の出身",tail="晴れが好き\n\nお気に入りの帽子",body=first+"\n　\n\n"+tail;
  s.hero="共通の性格";
  await act("editPersona");set("nickname","旅人");set("profileMode","inherit");set("bio",body);
  await act("savePersona");const id=s.personas[0].id;
  await act("useDefault",id);await act("save");await act("saveBook");
  const old=compose();assert.ok(old.includes(s.hero+"\n"+body));
  await act("export");assert.equal(JSON.parse(f.files.at(-1).data).version,2);
  await act("editPersona",id);assert.equal(field("introBox").open,false);
  assert.match(field("introAction").innerHTML,/本文の最初の段落を冒頭へ/);
  await act("moveIntro");
  const result=first+"\n"+s.hero+"\n"+tail;
  assert.equal(field("intro").value,first);assert.equal(field("bio").value,tail);
  assert.equal(field("previewText").textContent,result);
  assert.equal(compose(),old);assert.ok(f.context().dirty());
  await act("moveIntro");assert.equal(field("bio").value,body);assert.ok(!f.context().dirty());
  await act("moveIntro");await act("savePersona",id);
  assert.ok(compose().includes("【夢主設定・人物資料】\n"+result.trimStart()));assert.equal(s.books[0].prompt,old);
  await act("export");const json=f.files.at(-1).data;
  assert.equal(JSON.parse(json).version,3);
  await act("backup");const file=field("file");
  file.files=[{text:async()=>json}];await file.onchange({target:file});await act("import");
  assert.ok(compose().includes("【夢主設定・人物資料】\n"+result.trimStart()));assert.equal(f.state().books[0].prompt,old);
  await act("editPersona",id);assert.equal(field("introBox").open,true);
  await act("clonePersona",id);await act("savePersona");
  assert.equal(f.state().personas[1].intro,first);
  await act("editPersona",id);set("profileMode","standalone");assert.equal(field("bio").value,result);
  set("profileMode","inherit");assert.equal(field("previewText").textContent,result);
  set("profileMode","standalone");await act("savePersona",id);
  assert.equal(f.state().personas[0].intro,undefined);
  assert.equal(f.state().personas[0].body,result);
});
test("冒頭を手入力・削除し、独立本文からの再比較で古い冒頭が重複しない",async()=>{
  const f=fixture(),{act,set,field}=f,s=f.state();
  s.hero="共通の設定";
  await act("editPersona");set("nickname","旅人");set("profileMode","inherit");
  set("intro","別名");set("action0","exclude");
  assert.equal(field("previewText").textContent,"別名");
  await act("savePersona");const id=s.personas[0].id;
  await act("editPersona",id);set("intro","");
  assert.ok(f.context().dirty());await act("savePersona",id);assert.equal(s.personas[0].intro,undefined);
  await act("editPersona",id);set("intro","別名");set("profileMode","standalone");
  set("bio",s.hero);await act("compareCommon");
  assert.equal(field("intro").value,"");assert.equal(field("previewText").textContent,s.hero);
});
test("冒頭の保存失敗時には入力を残し、保存形式も移行しない",async()=>{
  const f=fixture(),{act,set,field}=f,s=f.state();
  await act("editPersona");set("nickname","仮名");set("profileMode","inherit");
  set("intro","仮の出身地");set("bio","趣味");
  f.failSave();await assert.rejects(act("savePersona"),/保存失敗/);
  assert.equal(field("intro").value,"仮の出身地");assert.equal(field("bio").value,"趣味");
  assert.equal(s.profileRevision,2);assert.equal(s.personas.length,0);
});

function linkedProfile(id,change){
  return {id,name:id,mode:"inherit",auto:false,work:"",series:"",char:"",world:"",stage:"",
    includeWork:false,body:"",overrides:change?{common:change}:{}};
}
test("既存の全文変更を整理。古い趣味は本人が共通に戻し、肌だけを固定。別の夢主と本棚は不変",async()=>{
  const f=fixture(),{act,set,field,compose}=f,s=f.state();
  const replace=body=>({action:"replace",body});
  s.hero="27歳\n色白\n読書と旅\n穏やか";
  s.profileRevision=3;
  s.personas=[{...linkedProfile("海",replace("27歳\n日焼け\n読書\n穏やか")),intro:"港町",body:"帽子"},
    linkedProfile("山",replace("21歳\n色白\n読書と旅\n穏やか")),linkedProfile("空",{action:"exclude"}),linkedProfile("森")];
  s.defaultPersona="海";
  await act("save");await act("saveBook");
  const old=compose(),original=structuredClone(s);
  await act("standard");assert.match(field("lineHint0").textContent,/海、山、空/);
  await act("editPersona","海");assert.match(field("organizeTools").innerHTML,/共通との違いを整理/);
  await act("splitPersona","organize");
  assert.deepEqual(s,original);
  assert.equal(field("previewText").textContent,"港町\n27歳\n日焼け\n読書\n穏やか\n帽子");
  assert.match(field("status0").textContent,/引き継ぐ/);assert.match(field("status1").textContent,/変更.*要確認/);
  assert.equal(field("excerpt1").textContent,"日焼け");
  assert.equal(field("action2").value,"replace");set("action2","");
  assert.match(field("changeSummary").textContent,/変更 1件・除外 0件/);
  await act("savePersona","海");
  assert.equal(s.heroBlocks.length,4);assert.equal(Object.keys(s.personas[0].overrides).length,1);
  assert.equal(Object.keys(s.personas[1].overrides).length,4);
  assert.ok(compose().includes("港町\n27歳\n日焼け\n読書と旅\n穏やか\n帽子"));
  await act("standard");set("common","28歳");set("common1","そばかす");set("common2","映画");await act("profileSave");
  assert.ok(compose().includes("港町\n28歳\n日焼け\n映画\n穏やか\n帽子"));
  assert.equal(s.books[0].prompt,old);
  await act("profile");set("once","山");assert.equal(field("common").value,"21歳\n色白\n読書と旅\n穏やか");
  set("once","空");assert.equal(field("common").value,"");
  set("once","森");assert.equal(field("common").value,"28歳\nそばかす\n映画\n穏やか");
});
test("改行・句点・手動の分割後も改行が増えず、v4 再読込と共通の更新ができる",async()=>{
  const f=fixture(),{act,set,field,compose}=f,s=f.state();
  s.hero="27歳。歌が好き。\n青い帽子";const before=compose();
  await act("standard");assert.match(field("lineHint0").textContent,/2 項目/);
  await act("editPersona");set("nickname","別世界");set("profileMode","inherit");
  set("showInherited",true);await act("splitPersona","lines:0");
  assert.equal(field("part0").hidden,false);
  await act("splitPersona","sentences:0");
  assert.equal(field("part2").hidden,false);
  set("cut2","書き換え");await assert.rejects(act("splitPersona","manual:2"),/改行/);
  set("cut2","青い\n帽子");await act("splitPersona","manual:2");
  assert.equal(field("previewText").textContent,s.hero);
  set("action0","exclude");set("action2","replace");set("changed2","白い");set("intro","名前");
  assert.match(field("status0").textContent,/除外/);
  assert.equal(field("previewText").textContent,"名前\n歌が好き。\n白い帽子");
  set("profileMode","standalone");set("profileMode","inherit");
  assert.equal(field("previewText").textContent,"名前\n歌が好き。\n白い帽子");
  await act("savePersona");assert.equal(compose(),before);
  await act("useDefault",s.personas[0].id);await act("export");const json=f.files.at(-1).data;
  assert.equal(JSON.parse(json).version,4);
  await act("backup");const file=field("file");file.files=[{text:async()=>json}];
  await file.onchange({target:file});await act("import");
  await act("standard");set("common3","シャツ");await act("profileSave");
  assert.ok(compose().includes("名前\n歌が好き。\n白いシャツ"));
});
test("整理の確認をキャンセル・保存失敗・独立保存しても共通や他の個別差分を変更しない",async()=>{
  for(const mode of ["cancel","fail","standalone"]){
    const f=fixture(()=>mode!=="cancel"),{act,set,field}=f,s=f.state();
    s.hero="年齢\n趣味";s.personas=[linkedProfile("甲",{action:"replace",body:"別の年齢\n趣味"}),linkedProfile("乙",{action:"exclude"})];
    const old=structuredClone(s);
    await act("editPersona","甲");await act("splitPersona","organize");
    if(mode==="standalone"){
      set("profileMode","standalone");await act("savePersona","甲");
      assert.equal(s.personas[0].body,"別の年齢\n趣味");assert.equal(s.hero,old.hero);
      assert.equal(s.heroBlocks,undefined);assert.deepEqual(s.personas[1],old.personas[1]);continue;
    }
    if(mode==="fail"){f.failSave();await assert.rejects(act("savePersona","甲"),/保存失敗/)}
    else await act("savePersona","甲");
    assert.deepEqual(s,old);assert.equal(field("changed0").value,"別の年齢");
    assert.equal(field("action1").value,"");assert.ok(f.context().dirty());
  }
});
test("独立コピーに連続した相違があり別プロフィールが元の項目を参照していても、確認後に一致行を復元",async()=>{
  const f=fixture(),{act,set,field}=f,s=f.state();
  s.hero="名前\n年齢\n趣味\n性格";
  const body="別名\n別の年齢\n趣味\n別の性格";
  s.personas=[linkedProfile("他",{action:"exclude"})];
  await act("editPersona");set("nickname","コピー");set("bio",body);
  await act("compareCommon");
  assert.equal(field("previewText").textContent,body);
  assert.equal(field("action2").value,"");assert.match(field("status3").textContent,/要確認/);
  set("action3","");await act("savePersona");
  await act("profile");set("once",s.personas[1].id);assert.equal(field("common").value,"別名\n別の年齢\n趣味\n性格");
  set("once","他");assert.equal(field("common").value,"");
});

test("整理後と再編集時は変更・除外だけを表示し、共通に戻した項目は保存対象からも外す",async()=>{
  const f=fixture(),{act,field,set}=f,s=f.state();
  s.hero="年齢\n肌\n体格\n髪\n性格\n口調\n趣味";
  const personal=s.hero.replace("肌","日焼け");
  s.personas=[linkedProfile("海",{action:"replace",body:personal})];
  const visible=()=>f.context().blocks.flatMap((_,i)=>field("part"+i).hidden?[]:[i]);
  await act("editPersona","海");await act("splitPersona","organize");
  assert.deepEqual(visible(),[1]);assert.equal(field("previewText").textContent,personal);
  await act("savePersona","海");await act("editPersona","海");
  assert.deepEqual(visible(),[1]);assert.equal(field("splitNotice").textContent,"");
  assert.doesNotMatch(field("status1").textContent,/要確認/);
  set("showInherited",true);assert.equal(visible().length,7);
  assert.ok(!f.context().dirty());assert.equal(field("previewText").textContent,personal);
  set("action4","exclude");set("showInherited",false);assert.deepEqual(visible(),[1,4]);
  field("part1").open=true;set("action1","");
  assert.deepEqual(visible(),[4]);assert.equal(field("part1").open,false);
  assert.equal(field("previewText").textContent,"年齢\n肌\n体格\n髪\n口調\n趣味");
  set("showInherited",true);await act("savePersona","海");
  assert.deepEqual(s.personas[0].overrides,{[s.heroBlocks[4].id]:{action:"exclude"}});
  await act("editPersona","海");assert.deepEqual(visible(),[4]);
  set("action4","");await act("savePersona","海");await act("editPersona","海");
  assert.deepEqual(visible(),[]);assert.equal(field("changeFilter").hidden,false);
  assert.deepEqual(s.personas[0].overrides,{});assert.match(field("changeSummary").textContent,/変更なし/);
  set("showInherited",true);assert.equal(visible().length,7);
  set("action3","replace");set("changed3","短髪");set("showInherited",false);
  assert.deepEqual(visible(),[3]);assert.equal(field("changed3").value,"短髪");
});
test("執筆設定の保存失敗時は文・履歴を確定せずフォームを保つ",async()=>{
  const f=fixture(),before=structuredClone(f.state());
  await f.act("writing");f.set("base","別の固定文");f.set("style","静かに");
  f.failSave();
  await assert.rejects(f.act("saveWriting"),/保存失敗/);
  assert.deepEqual(f.state(),before);
  assert.equal(f.field("base").value,"別の固定文");
  assert.ok(f.context().dirty());
});
test("身長0は拒否し未反映のシチュ入力は閉じる前に確認",async()=>{
  const f=fixture(()=>false);
  const c=f.state().cast[0],before=structuredClone(c);
  await f.act("manage");await f.act("editChar",c.id);
  f.set("charHeight","0");
  await assert.rejects(f.act("saveChar",c.id),/正の数/);
  assert.deepEqual(c,before);
  await f.act("pick","situation");
  f.set("text","窓辺で読書");await f.act("close");
  assert.ok(f.field("dialog").open);
  assert.equal(f.field("text").value,"窓辺で読書");
});
