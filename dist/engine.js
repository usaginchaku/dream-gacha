"use strict";
const labels={character:"キャラクター",relationship:"関係性",situation:"シチュエーション",mood:"雰囲気",extra:"追加条件"};
const keys=Object.keys(labels),fields=keys.slice(1);
const targets={generic:"共通",chatgpt:"ChatGPT",claude:"Claude",gemini:"Gemini",muse:"Muse"};
const copy=o=>structuredClone(o);
const unique=a=>[...new Set(a)];
const id=()=>crypto.randomUUID();
const defaultFilter=()=>({work:"",series:"",tag:"",favorites:false,min:"",max:"",categories:{}});
const promptRevision="0.2.2";
const conditionMark="{{ここにキャラクター・作品・関係性・シチュエーション・雰囲気・追加条件・夢主設定などを挿入}}";
const openingDraft={character:"pack-9c9b4c3a7445ca",relationship:"両片想い",situation:"夕立に降られ、軒先で肩を寄せて雨宿りする",mood:"じれったい",extra:"手や指先の接触を印象的に描く",free:"",sub:""};
const initial=()=>({
  openingRevision:2,
  promptRevision,
  castRevision:2,cast:copy(CAST),pools:copy(SEED.pools),world:"canon",stage:"",stages:copy(SEED.stages),
  hero:SEED.hero,byWork:copy(SEED.byWork),base:SEED.base,model:"generic",wrap:false,style:"",
  draft:{...openingDraft},
  locks:{},filter:defaultFilter(),notes:[],history:[],books:[],templates:[]
});
const findChar=(s,d=s.draft)=>s.cast.find(c=>c.id===d.character);
const stageOf=s=>s.stages.find(t=>t.id===s.stage);
const nameOf=c=>c?.name.replace(/[（(]成人版[）)]$/,"")||"未選択";
const workOf=c=>[c?.work,c?.series].filter(Boolean).join("  /  ");
const rules=Object.fromEntries(fields.map(k=>[k,SEED.rules[k].map(([name,src])=>[name,new RegExp(src)])]));
const category=(k,x)=>rules[k].find(([name,re])=>re.test(x))?.[0]||(k==="situation"?"日常":"その他");
const modern=new RegExp(SEED.modern+"|スマホ|スマートフォン|オンライン|SNS|アプリ|自販機|既読|チャット|終バス|配信|着信|ゲーム機|パソコン|イヤフォン|ソファで映画");
const school=new RegExp(SEED.school);
function fits(x,w){
  if(!x||w==="unrestricted")return true;
  if(w==="canon")return !modern.test(x)&&!school.test(x);
  return w==="school"||!school.test(x)||modern.test(x);
}
function candidates(s,k,f=s.filter){
  if(k==="character")return s.cast.filter(c=>!c.archived&&(!f.work||f.work===c.work)&&(!f.series||f.series===c.series)&&
    (!f.tag||c.tags.includes(f.tag))&&(!f.favorites||c.favorite)&&(!f.min||c.heightCm&&c.heightCm>=+f.min)&&(!f.max||c.heightCm&&c.heightCm<=+f.max)).map(c=>c.id);
  return s.pools[k].filter(x=>(k!=="situation"||fits(x,s.world))&&(!f.categories[k]||f.categories[k]===category(k,x)));
}
function incompatible(rel,x){
  return (/恋人同士|両想い|幼なじみ|何年も|付き合って|同棲|親友|元恋人|戦友/.test(rel)&&/初対面|初めて顔を合わせ|初めて出会|初めて二人で話/.test(x))||
    (/片想い|交際前|付き合う直前|付き合っていない|知り合ったばかり/.test(rel)&&/別れ話|付き合って初めて|恋人としての記念日|恋人同士として/.test(x));
}
function draw(s,only=null,count=1){
  const changing=keys.filter(k=>(!only||k===only)&&!s.locks[k]);
  if(!changing.length)throw Error("固定を解除すると引き直せます");
  const pools={};
  for(const k of changing){
    pools[k]=candidates(s,k);
    if(!pools[k].length)throw Error(labels[k]+"の候補がありません。絞り込みや候補を確認してください");
  }
  const out=[];
  for(let i=0;i<count;i++){
    const d=copy(s.draft);
    for(const k of changing){
      let options=pools[k];
      if(k==="situation"||k==="relationship"&&!changing.includes("situation")){
        const consistent=options.filter(x=>k==="situation"?!incompatible(d.relationship,x):!incompatible(x,d.situation));
        if(consistent.length)options=consistent;
      }
      const fresh=options.filter(x=>x!==d[k]&&!out.some(prev=>prev[k]===x));
      const other=options.filter(x=>x!==d[k]);
      const list=fresh.length?fresh:other.length?other:options;
      d[k]=list[Math.floor(Math.random()*list.length)];
    }
    // Small pools can repeat a full combination even when each field varies.
    const repeated=()=>out.some(p=>changing.every(k=>p[k]===d[k]));
    if(repeated()){
      for(const k of changing){
        const prev=d[k];
        const alternative=pools[k].find(x=>{
          if(x===prev||x===s.draft[k])return false;
          if(k==="relationship"&&incompatible(x,d.situation))return false;
          if(k==="situation"&&incompatible(d.relationship,x))return false;
          return !out.some(p=>changing.every(j=>p[j]===(j===k?x:d[j])));
        });
        if(alternative!==undefined){d[k]=alternative;break}
      }
      if(repeated())continue;
    }
    if(d.situation!==s.draft.situation)delete d.twist;
    if(d.character!==s.draft.character)delete d.personal;
    out.push(d);
  }
  if(out.length===1&&changing.every(k=>out[0][k]===s.draft[k]))throw Error("ほかの候補がありません。絞り込みをゆるめてください");
  return out;
}
function profiles(s){
  const c=findChar(s);
  return s.draft.personal||{common:s.hero,work:s.byWork[c?.work]||""};
}
function notesFor(s){
  const c=findChar(s);
  return s.notes.filter(n=>n.enabled&&(!n.char||n.char===c?.id)&&(!n.work||n.work===c?.work)&&
    (!n.world||n.world===s.world)&&(!n.stage||n.stage===s.stage));
}
function compose(s){
  const d=s.draft,c=findChar(s),w=SEED.worlds[s.world],p=profiles(s),stage=stageOf(s);
  if(!c)throw Error("キャラを選択してください");
  const chunks=[];
  function add(title,x){if(x?.trim())chunks.push("【"+title+"】\n"+x.trim())}
  const stock=CAST.find(x=>x.id===c.id);
  const original=stock?.name===c.name;
  const height=original&&stock.heightText===c.heightText
    ?c.heightText?.replace(/^成人版は公式未設定（(.+)）$/,"$1"):c.heightText;
  add("キャラ",original?nameOf(c).replace("・成人版）","）"):c.name);
  add("作品",c.work);add("部・シリーズ",c.series);add("公称身長",height);
  add("世界観",w.label+"　"+w.prompt);
  if(stage)add("舞台・"+stage.title,stage.body);
  for(const k of fields)add(labels[k],d[k]);
  add("物語に織り込むひとひねり",d.twist);add("補助シチュ",d.sub);add("夢主設定",p.common);add("作品別の夢主設定・"+c.work,p.work);
  for(const n of notesFor(s))add((n.char?"キャラカルテ":"補足設定")+"・"+n.title,n.body);
  add("文章の好み",s.style);add("今回だけの追加指定",d.free);
  const mark=s.base.includes(conditionMark)?conditionMark:"（ここに今回の条件が入ります）",conditions=chunks.join("\n\n");
  const plain="Markdownの見出し（#）、太字（**）、箇条書き、水平線、コードブロックは使わないでください。";
  let base=s.base;
  if(s.wrap){
    const format="二行目以降に、完成稿の本文のみを装飾のないプレーンテキストで出力してください。Markdownの見出し、太字、箇条書き、水平線、コードブロックは使わないでください。";
    const rule=base.includes(format)?format:plain;
    base=base.includes(rule)?base.replace(rule,SEED.wrap):base+"\n\n"+SEED.wrap;
  }
  const prompt=base.includes(mark)?base.replace(mark,()=>conditions):base+"\n\n"+conditions;
  return [prompt,SEED.variants[s.model]].filter(Boolean).join("\n\n").trim();
}
function snapshot(s,d=s.draft){
  return {draft:copy(d),world:s.world,stage:s.stage,locks:copy(s.locks),character:copy(findChar(s,d)),time:Date.now()};
}
function restore(s,snap){
  const d=copy(snap.draft);
  if(!findChar(s,d)&&snap.character?.id)s.cast.push({tags:[],...copy(snap.character)});
  if(!findChar(s,d))throw Error("この条件に対応するキャラが見つかりません");
  s.draft=d;s.stage=snap.stage;s.locks=copy(snap.locks);
  s.world=stageOf(s)?.worldMode||snap.world;
}
// Apply the new defaults once. Never override favorites or an explicit lock.
function refreshCast(s){
  if(s.castRevision>=2)return s;
  const retired=new Set(CAST.filter(c=>c.retiredIn===2).map(c=>c.id));
  for(const c of s.cast){
    if(retired.has(c.id)&&!c.favorite&&!(c.id===s.draft.character&&s.locks.character))c.archived=true;
  }
  s.castRevision=2;
  return s;
}
function migrate(old){
  const s=initial();
  if(!Array.isArray(old.characters)||!old.characters.length)throw Error("キャラ一覧のないバックアップです");
  s.castRevision=1;delete s.promptRevision;
  s.cast=old.characters.map(c=>({tags:[],...c}));
  for(const k of fields)if(Array.isArray(old.pools?.[k]))s.pools[k]=old.pools[k];
  s.hero=old.protagonistProfile??s.hero;s.byWork=old.workProtagonistProfiles||s.byWork;
  s.base=old.basePrompt||s.base;s.model=old.promptVariant||"generic";s.wrap=!!old.wrapCodeBlock;
  s.world=old.worldMode||"canon";s.locks=old.locks||{};
  s.draft={...Object.fromEntries(fields.map(k=>[k,old.values?.[k]||""])),character:s.cast.some(c=>c.id===old.characterId)?old.characterId:s.cast[0].id,free:old.freeExtra||"",sub:old.supportingSituation||""};
  if(old.requestProtagonist)s.draft.personal={common:old.requestProtagonist.protagonistProfile,work:old.requestProtagonist.workProtagonistProfile};
  const entries=old.promptSettings?.entries||[];
  if(entries.some(x=>x.kind==="stage"))s.stages=entries.filter(x=>x.kind==="stage").map(({id,title,body,worldMode})=>({id,title,body,worldMode:worldMode||"unrestricted"}));
  for(const n of entries.filter(x=>x.kind!=="stage")){
    const scope=n.scope||{};
    for(const char of scope.characterIds?.length?scope.characterIds:[""])
      s.notes.push({id:id(),char,work:scope.works?.[0]||"",world:scope.worldModes?.[0]||"",stage:scope.stageIds?.[0]||"",title:n.title||"補足",body:n.body||"",enabled:false});
  }
  for(const item of [...(old.presets||[]),...(old.novels||[])]){
    const x=item.snapshot||{},c=x.character;
    const d={...Object.fromEntries(fields.map(k=>[k,x[k]||""])),character:c?.id||"",free:x.freeExtra||"",sub:x.supportingSituation||"",personal:{common:x.protagonistProfile||"",work:x.workProtagonistProfile||""}};
    s.books.push({id:id(),name:item.title||item.name||"無題",body:item.body||"",memo:item.memo||"",favorite:!!item.favorite,prompt:item.promptSnapshot||x.prompt||"",snap:{draft:d,character:c,world:x.worldMode||"canon",stage:"",locks:{},time:Date.parse(item.createdAt)||Date.now()}});
  }
  return s;
}
function validateImport(s){
  validate(s);
  const fail=()=>{throw Error("バックアップ内のデータが不正です")};
  for(const items of [s.cast,s.stages,s.notes,s.books]){
    const ids=new Set();
    for(const item of items){
      if(typeof item.id!=="string"||!item.id.trim()||ids.has(item.id))fail();
      ids.add(item.id);
    }
  }
  const validChar=c=>typeof c.name==="string"&&typeof c.work==="string"&&
    [c.series,c.heightText].every(x=>x==null||typeof x==="string");
  if(!s.cast.every(validChar))fail();
  for(const x of [...s.history,...s.books.map(b=>b.snap)]){
    if(x.character&&(!validChar(x.character)||x.character.id!==x.draft.character))fail();
  }
  return s;
}
function validate(s){
  const fail=()=>{throw Error("バックアップの形式が正しくありません")};
  const str=x=>typeof x==="string";
  const validSnap=x=>x?.draft&&keys.every(k=>str(x.draft[k]))&&[x.draft.free,x.draft.sub,x.draft.twist,x.draft.personal?.common,x.draft.personal?.work].every(a=>a==null||str(a))&&Object.hasOwn(SEED.worlds,x.world)&&x.locks&&typeof x.locks==="object";
  if(!s||!validSnap(s)||!str(s.base)||!Object.hasOwn(targets,s.model)||!s.filter?.categories||!s.byWork||!Object.values(s.byWork).every(str)||!str(s.hero)||!str(s.style)||
    ![s.cast,s.stages,s.notes,s.books,s.history,s.templates].every(Array.isArray)||!findChar(s)||
    !s.cast.every(c=>c&&str(c.name)&&str(c.id)&&Array.isArray(c.tags)&&c.tags.every(str))||
    !fields.every(k=>Array.isArray(s.pools?.[k])&&s.pools[k].every(str))||
    !s.stages.every(t=>t&&str(t.title)&&str(t.body)&&Object.hasOwn(SEED.worlds,t.worldMode))||
    !s.notes.every(n=>n&&str(n.title)&&str(n.body))||
    !s.templates.every(t=>str(t?.base))||!s.history.every(validSnap)||!s.books.every(b=>str(b?.name)&&str(b.body)&&str(b.prompt)&&validSnap(b.snap)))fail();
  if(s.promptRevision!==promptRevision){
    if(s.base!==SEED.base){
      s.templates.unshift({base:s.base,time:Date.now()});
      s.base=SEED.base;
    }
    s.promptRevision=promptRevision;
  }
  compose(s);
  return refreshCast(s);
}

// Only upgrade the untouched opening example on startup, never on explicit import.
function updateOpening(s){
  if(s.openingRevision>=2)return false;
  s.openingRevision=2;
  if(s.draft.character!=="jojo-p3-kakyoin"||s.history.length||s.books.length||
    s.world!=="canon"||s.stage||s.draft.personal||s.draft.twist||Object.values(s.locks).some(Boolean)||
    findChar(s)?.favorite||!fields.every(k=>s.draft[k]===openingDraft[k])||s.draft.sub||s.draft.free)return true;
  const next=findChar(s,openingDraft);
  if(next&&!next.archived&&next.name==="三日月宗近")s.draft.character=next.id;
  return true;
}
