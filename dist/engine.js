"use strict";
const labels={character:"キャラクター",relationship:"関係性",situation:"シチュエーション",mood:"雰囲気",extra:"追加条件"};
const keys=Object.keys(labels),fields=keys.slice(1);
const targets={generic:"共通",chatgpt:"ChatGPT",claude:"Claude",gemini:"Gemini",muse:"Muse"};
const copy=o=>structuredClone(o);
const unique=a=>[...new Set(a)];
const id=()=>crypto.randomUUID();
const defaultFilter=()=>({work:"",series:"",tag:"",favorites:false,min:"",max:"",categories:{}});
const castRevision=3;
const wordingRevision=3;
const legacyHero=SEED.hero.replace("ネームレスの夢主","ネームレス主人公");
const dreamProfile=text=>text===legacyHero?SEED.hero:text;
const openingDraft={character:"pack-9c9b4c3a7445ca",relationship:"両片想い",situation:"夕立に降られ、軒先で肩を寄せて雨宿りする",mood:"じれったい",extra:"手や指先の接触を印象的に描く",free:"",sub:""};
const initial=()=>({
  profileRevision:2,openingRevision:2,bondRevision:1,encounterRevision:1,wordingRevision,
  promptRevision,
  castRevision,cast:copy(CAST),pools:stockPools(),world:"canon",stage:"",stages:copy(SEED.stages),
  hero:"ネームレスの夢主。性別・外見を一律に決めず、状況に自然な言動を描く。",
  byWork:Object.fromEntries(Object.entries(SEED.byWork).map(([k,v])=>[k,v.replaceAll("成人女性の","").replaceAll("成人女性","人物")])),
  presets:[],personas:[],defaultPersona:"",prefs:{},avoid:"",format:defaults(),base:standardBase,model:"generic",wrap:false,style:"",
  draft:{...openingDraft},
  locks:{},filter:defaultFilter(),notes:[],history:[],books:[],templates:[]
});
const findChar=(s,d=s.draft)=>s.cast.find(c=>c.id===d.character);
const stageOf=s=>s.stages.find(t=>t.id===s.stage);
const nameOf=c=>c?.name.replace(/[（(]成人版[）)]$/,"").replace("・成人版）","）")||"未選択";
// Keep the original lookup keys for filters and preset links.
const canonLabel=x=>x==="主人公"?"原作主人公":x;
const workOf=c=>[c?.work,canonLabel(c?.series)].filter(Boolean).join("  /  ");
const rules=Object.fromEntries(fields.map(k=>[k,SEED.rules[k].map(([name,src])=>[name,new RegExp(src)])]));
const category=(k,x)=>(k==="situation"&&encounterInfo.get(x)?.categoryName)||
  (k==="relationship"&&x===friendship?"友情系":"")||rules[k].find(([name,re])=>re.test(x))?.[0]||(k==="situation"?"日常":"その他");
function fitsHeight(c,f){
  if(!f.min&&!f.max)return true;
  if(!c.heightCm||f.min&&c.heightCm<+f.min)return false;
  return !f.max||(c.heightText?.endsWith("cm超")?c.heightCm<+f.max:c.heightCm<=+f.max);
}
function candidates(s,k,f=s.filter,c=findChar(s)){
  if(k==="character")return s.cast.filter(c=>!c.archived&&(!f.work||f.work===c.work)&&(!f.series||f.series===c.series)&&
    (!f.tag||c.tags.includes(f.tag))&&(!f.favorites||c.favorite)&&fitsHeight(c,f)).map(c=>c.id);
  const setting=stockSetting(s);
  return s.pools[k].filter(x=>s.prefs?.[k]?.[x]!=="rest"&&((s.draft.recipe||s.format).age!=="原作年齢"||!/成人同士|前戯|欲情|ディープキス|押し倒/.test(x))&&
    (k!=="situation"||fitsScene(s,x,c,setting))&&(!f.categories[k]||f.categories[k]===category(k,x)));
}
function incompatible(rel,x){
  if(starts.test(x)&&!starts.test(rel)){
    if(/幼なじみ|元恋人|再び巡り|長年付き合って|戦友|年に一度|同居|ルームメイト|常連客|久しぶり|何年|疎遠|名前しか|家族ぐるみ|暮らして/.test(rel))return true;
    if(!x.includes("オンラインで仲良く")&&/恋心|片想い|両想い|好意|脈がない|知り合|友人同士|親友|恋人|喧嘩|告白|顔見知り|仲直り|相棒|付き合う|数か月|腐れ縁|初恋|再会|友達以上|軽口|以前|かつて|長年/.test(rel))return true;
  }
  if(rel.includes("初対面")&&/オンラインで仲良く|普段|いつも|喧嘩|告白|昔好き|仲直り/.test(x))return true;
  if(rel.includes("手紙を交わして")&&/オンラインで|再会|顔を合わせる|いつもの帰り道/.test(x))return true;
  if(/恋心はない/.test(rel)&&/恋人と|恋人になって|告白しよう/.test(x))return true;
  return (starts.test(rel)&&/再会|恋人と|付き合って|仲直り|以前|いつもの|久しぶり|恋人になって/.test(x))||
    (/恋人未満|片想い|恋心を自覚|付き合う直前|元恋人|返事待ち|返事を待って|復縁する直前/.test(rel)&&/恋人と会い|恋人と久しぶり|恋人になって/.test(x))||
    (/恋人同士|の恋人|婚約者|新婚|同僚|相棒|腐れ縁|両想い|幼なじみ|何年も|付き合って|同棲|親友|元恋人|戦友/.test(rel)&&/初対面|初めて顔を合わせ|初めて出会|初めて二人で話/.test(x))||
    (/片想い|交際前|付き合う直前|付き合っていない|知り合ったばかり/.test(rel)&&/別れ話|付き合って初めて|恋人としての記念日|恋人同士として/.test(x));
}
function draw(s,only=null,count=1){
  // Restored specifications apply to that draft. A fresh roll uses current settings.
  if((!only||only==="character")&&(s.draft.recipe||s.draft.preset)){
    s={...s,draft:{...s.draft}};
    delete s.draft.recipe;delete s.draft.preset;
  }
  const changing=keys.filter(k=>(!only||k===only)&&!s.locks[k]);
  if(!changing.length)throw Error("固定を解除すると引き直せます");
  const setting=stockSetting(s);
  const available={},cast=new Map(s.cast.map(c=>[c.id,c]));
  for(const k of changing){
    available[k]=candidates(s,k,s.filter,changing.includes("character")?null:findChar(s));
    if(k==="relationship")available[k]=bondOptions(s,available[k]);
    if(!available[k].length)throw Error(labels[k]+"の候補がありません。絞り込みや候補を確認してください");
  }
  // Avoid committing to a spoken reply when every available extra rules it out.
  if(available.situation&&available.extra?.every(x=>unspokenLove.has(x))){
    available.situation=available.situation.filter(x=>x!==spokenLove);
    if(!available.situation.length)throw Error("シチュエーションに合う追加条件がありません。固定や絞り込みを確認してください");
  }
  const out=[];
  for(let i=0;i<count;i++){
    const d=copy(s.draft),pools={};
    for(const [index,k] of changing.entries()){
      let list=available[k];
      if(k==="character"){
        const scenes=available.situation||[d.situation];
        const fitting=list.filter(character=>scenes.some(x=>fitsScene(s,x,cast.get(character),setting)));
        if(fitting.length||available.situation)list=fitting;
      }
      if(k==="situation")list=list.filter(x=>fitsScene(s,x,cast.get(d.character),setting));
      if(k!=="character"){
        const fixed={...d};
        for(const later of changing.slice(index+1))fixed[later]="";
        // Check narrow downstream pools before committing to a relationship.
        // Stop at the first match, without materializing a table of pairs.
        const consistent=list.filter(x=>{
          const next={...fixed,[k]:x};
          if(clashes(next))return false;
          if(k==="relationship"&&available.situation&&!available.situation.some(scene=>
            fitsScene(s,scene,cast.get(d.character),setting)&&!clashes({...next,situation:scene})))return false;
          if((k==="relationship"||k==="situation")&&next.relationship.includes(friendship)){
            if(available.mood&&!available.mood.some(m=>!clashes({...next,mood:m})))return false;
            if(available.extra&&!available.extra.some(e=>!clashes({...next,extra:e})))return false;
          }
          return true;
        });
        if(consistent.length)list=consistent;
        else if(!clashes({...fixed,[k]:""}))
          throw Error(labels[k]+"に合う候補がありません。固定や絞り込みを確認してください");
      }
      if(!list.length)throw Error("世界観に合う候補がありません");
      pools[k]=list;
      d[k]=choose(s,k,list,d,out,cast);
    }
    // Small pools can repeat a full combination even when each field varies.
    const repeated=()=>out.some(p=>changing.every(k=>p[k]===d[k]));
    if(repeated()){
      for(const k of changing){
        const prev=d[k];
        const alternative=pools[k].find(x=>{
          if(x===prev||x===s.draft[k])return false;
          const alt={...d,[k]:x};
          if(clashes(alt)||!fitsScene(s,alt.situation,findChar(s,alt),setting))return false;
          return !out.some(p=>changing.every(j=>p[j]===(j===k?x:d[j])));
        });
        if(alternative!==undefined){d[k]=alternative;break}
      }
      if(repeated())continue;
    }
    checkTwist(d);
    if(d.character!==s.draft.character)resetCharacterSettings(d);
    out.push(d);
  }
  if(out.length===1&&changing.every(k=>out[0][k]===s.draft[k]))throw Error("ほかの候補がありません。絞り込みをゆるめてください");
  return out;
}
// A plain hero is the original single, untitled block. Never store two editable copies.
function commonBlocks(s){
  return s.heroBlocks??[{id:"common",title:"",body:s.hero}];
}
function withBlocks(s,blocks){
  const next={...s,heroBlocks:blocks};
  delete next.hero;
  return next;
}
function blockUsers(s,key){
  return s.personas.filter(p=>p.mode==="inherit"&&Object.hasOwn(p.overrides,key));
}
function profileText(blocks,changes={},extra="",intro=""){
  const parts=intro?[intro]:[];
  // A sentence split keeps the original line, even when its first part is excluded.
  let line="";
  for(const block of blocks){
    if(!block.inline&&line){parts.push(line);line=""}
    const edit=Object.hasOwn(changes,block.id)?changes[block.id]:null;
    if(edit?.action==="exclude")continue;
    const body=edit?edit.body:block.body;
    if(body)line+=body;
  }
  if(line)parts.push(line);
  if(extra)parts.push(extra);
  return parts.join("\n");
}
function resolvePersona(s,p,work){
  const inherit=p?.mode==="inherit";
  const common=!p?profileText(commonBlocks(s)):inherit?profileText(commonBlocks(s),p.overrides,p.body,p.intro):p.body;
  return {common,work:!p||inherit&&p.includeWork?s.byWork[work]||"":"",label:p?p.name:"共通・作品別"};
}
// Suggest only exact, unique, whole-line matches. Unmatched runs with several
// possible destinations are left for manual editing. Never run on load.
function comparePersona(s,body){
  let blocks=commonBlocks(s);
  if(!body.trim()||!profileText(blocks).trim())return null;
  if(body===profileText(blocks))return {blocks,overrides:{},body:""};
  if(blocks.length===1&&body!==blocks[0].body&&!body.startsWith(blocks[0].body+"\n")&&
     !blockUsers(s,blocks[0].id).length&&blocks[0].body.includes("\n")){
    blocks=splitBlock(blocks[0]);
  }
  const text="\n"+body+"\n",overrides={};
  let pos=0,first=0,matched=0;
  function gap(end,value){
    if(end===first)return !value;
    if(value&&end-first!==1)return false;
    for(let i=first;i<end;i++)overrides[blocks[i].id]=value?{action:"replace",body:value}:{action:"exclude"};
    return true;
  }
  for(const [i,b] of blocks.entries()){
    const needle="\n"+b.body+"\n",start=text.indexOf(needle);
    if(start<0||!b.body.trim())continue;
    if(start<pos||start!==text.lastIndexOf(needle)||!gap(i,text.slice(pos+1,start)))return null;
    matched++;
    first=i+1;
    pos=start+needle.length-1;
  }
  let extra=body.slice(pos);
  if(!matched)return null;
  if(first<blocks.length){
    if(!gap(blocks.length,extra))return null;
    extra="";
  }
  if(profileText(blocks,overrides,extra)!==body)return null;
  return {blocks,overrides,body:extra};
}
// Only split on explicit editing actions. Never infer a change from a load.
function profilePieces(text,method){
  if(method==="lines"){
    const leading=text.match(/^\n*/)[0];
    const lines=text.slice(leading.length).split(/\n(?=[^\n])/);
    lines[0]=leading+lines[0];
    return lines;
  }
  if(method==="sentences"){
    const parts=[];
    let start=0;
    for(const match of text.matchAll(/。(?=[^\n」』])/g)){
      parts.push(text.slice(start,match.index+1));
      start=match.index+1;
    }
    return [...parts,text.slice(start)];
  }
  // For an arbitrary cut the user inserts one newline in a scratch copy.
  const {cut}=method;
  let pos=0;
  while(pos<text.length&&text[pos]===cut[pos])pos++;
  if(!pos||pos===text.length||cut[pos]!=="\n"||cut.slice(pos+1)!==text.slice(pos)||
     /[\uD800-\uDBFF]/.test(text[pos-1]))throw Error("本文は変えずに、分けたい位置に改行を1つだけ入れてください");
  return [text.slice(0,pos),text.slice(pos)];
}
function splitBlock(block,method="lines"){
  return profilePieces(block.body,method).map((body,i)=>i?
    {id:id(),title:"",body,...(method==="lines"?{}:{inline:true})}:{...block,body});
}
// Align unique, ordered matches. Gaps remain explicit edits, never guessed links.
// A run with no corresponding common line stays attached to a neighbour.
function alignProfileParts(base,local,separator){
  const positions=values=>{
    const index=new Map();
    values.forEach((v,i)=>index.set(v,index.has(v)?-1:i));
    return index;
  };
  const a=positions(base),b=positions(local),anchors=[];
  for(const [i,value] of base.entries()){
    const j=b.get(value);
    if(!value.trim()||a.get(value)!==i||!(j>=0))continue;
    if(anchors.length&&anchors.at(-1)[1]>=j){anchors.length=0;break}
    anchors.push([i,j]);
  }
  const bodies=Array(base.length).fill(""),links=new Set();
  let x=0,y=0;
  for(const [i,j] of [...anchors,[base.length,local.length]]){
    const count=Math.min(i-x,j-y);
    for(let k=0;k<count;k++)bodies[x+k]=local[y+k];
    if(i<base.length){bodies[i]=local[j];links.add(i)}
    if(y+count<j){
      const extra=local.slice(y+count,j).join(separator);
      const at=x+count-1;
      if(at<0)bodies[0]=extra+separator+bodies[0];
      else bodies[at]+=separator+extra;
      links.delete(Math.max(0,at));
    }
    x=i+1;y=j+1;
  }
  return {bodies,links};
}
function splitOverrides(block,parts,method,edits,restoreLinks){
  const edit=edits[block.id];
  if(!edit)return edits;
  const next={...edits},base=parts.map(part=>part.body);
  delete next[block.id];
  let bodies=[],links=new Set();
  if(edit.action==="replace"){
    if(edit.body===block.body){
      bodies=base;links=new Set(base.map((_,i)=>i));
    }else if(method==="lines"||method==="sentences"){
      const local=profilePieces(edit.body,method);
      ({bodies,links}=alignProfileParts(base,local,method==="lines"?"\n":""));
    }else{
      // Without an exact prefix or suffix there is no safe cut in the variant.
      const start=edit.body.startsWith(base[0]),end=edit.body.endsWith(base[1]);
      if(start===end)throw Error("個別の文章の区切りが特定できません。改行か句点で分けてください");
      const cut=start?base[0].length:edit.body.length-base[1].length;
      bodies=[edit.body.slice(0,cut),edit.body.slice(cut)];
      links.add(start?0:1);
    }
  }
  parts.forEach((part,i)=>{
    if(restoreLinks&&links.has(i)&&bodies[i]===part.body)return;
    next[part.id]=bodies[i]?{action:"replace",body:bodies[i]}:{action:"exclude"};
  });
  if(bodies.some(t=>t&&!t.trim())||profileText(parts,next)!==profileText([block],edits))
    throw Error("元の本文を保てないため分割できません。空白や改行を確認してください");
  return next;
}
// Stage all related edits together. Only the profile being reviewed may regain
// links. Other profiles keep replacements (including intentional copies) fixed.
function planProfileSplit(plan,index,method,key){
  const block=plan.blocks[index],parts=splitBlock(block,method);
  if(parts.length<2||parts.some(x=>!x.body.trim()))throw Error("分けられる箇所がありません");
  const overrides=splitOverrides(block,parts,method,plan.overrides,true);
  const personas=plan.personas.map(p=>{
    if(p.id===key||p.mode!=="inherit"||!Object.hasOwn(p.overrides,block.id))return p;
    try{return {...p,overrides:splitOverrides(block,parts,method,p.overrides,false)}}
    catch{throw Error(p.name+" の内容を保てないため、分割できません")}
  });
  const blocks=plan.blocks.slice();
  blocks.splice(index,1,...parts);
  return {blocks,overrides,personas};
}
// Fallback for old independent copies with several edits in a row. Require at
// least one unambiguous link, plus an exact round trip before offering a draft.
function compareCopiedLines(s,text){
  const blocks=commonBlocks(s),first=blocks[0];
  if(!text.trim()||blocks.some(b=>b.inline||!b.body.trim()))return null;
  const base={...first,body:profileText(blocks)};
  const edits={[first.id]:{action:"replace",body:text}};
  let plan={blocks,personas:s.personas,overrides:edits};
  if(blocks.length===1){
    if(!first.body.includes("\n"))return null;
    plan=planProfileSplit(plan,0,"lines","");
  }else{
    if(blocks.some(b=>b.body.includes("\n")))return null;
    plan.overrides=splitOverrides(base,blocks,"lines",edits,true);
  }
  if(!plan.blocks.some(b=>!plan.overrides[b.id])||profileText(plan.blocks,plan.overrides)!==text)return null;
  return {...plan,body:""};
}
function validateProfiles(s,fail){
  const record=v=>v&&typeof v==="object"&&!Array.isArray(v);
  const string=v=>typeof v==="string";
  if(s.profileRevision!==undefined&&![2,3,4].includes(s.profileRevision))fail();
  if(s.heroBlocks===undefined){
    if(!string(s.hero))fail();
  }else if(s.hero!==undefined||!Array.isArray(s.heroBlocks)||!s.heroBlocks.length||
    !s.heroBlocks.every(b=>record(b)&&string(b.id)&&/^[\w-]+$/.test(b.id)&&!Object.hasOwn(Object.prototype,b.id)&&string(b.title)&&string(b.body)&&
      (b.inline===undefined||s.profileRevision===4&&b.inline===true)))fail();
  const blocks=commonBlocks(s),ids=new Set(blocks.map(b=>b.id));
  if(ids.size!==blocks.length)fail();
  for(const p of s.personas){
    if(p.mode===undefined)p.mode="standalone";
    if(p.mode==="standalone"){
      if(p.overrides!==undefined||p.includeWork!==undefined||p.intro!==undefined)fail();
      continue;
    }
    if(p.mode!=="inherit"||typeof p.includeWork!=="boolean"||!record(p.overrides))fail();
    if(p.intro!==undefined&&(![3,4].includes(s.profileRevision)||!string(p.intro)))fail();
    for(const [key,v] of Object.entries(p.overrides)){
      if(!ids.has(key)||!record(v))fail();
      if(v.action==="exclude"?v.body!==undefined:v.action!=="replace"||!string(v.body)||!v.body.trim())fail();
    }
  }
  s.profileRevision??=2;
}
function readBackup(data){
  if(data?.schema==="dream-gacha.full-backup"&&data.version===4){
    // Check the old identifiers and required fields before migrate assigns new IDs
    // and fills empty text. Presets and novels had separate ID namespaces.
    const {novels,presets=[]}=data.data||{};
    const validList=(items,valid)=>Array.isArray(items)&&items.every(x=>
      typeof x?.id==="string"&&x.id.trim()&&valid(x))&&new Set(items.map(x=>x.id)).size===items.length;
    if(!validList(novels,n=>typeof n.body==="string")||
       !validList(presets,p=>p.snapshot&&typeof p.snapshot==="object"&&!Array.isArray(p.snapshot)))
      throw Error("旧版の小説または保存条件が不正です");
    return validateImport(migrate(data.data));
  }
  if(data?.schema!=="yume-gacha.starlit"||![1,2,3,4].includes(data.version)||
    (data.version===1&&data.data?.profileRevision>=3)||
    (data.version>=2&&(data.data?.profileRevision!==data.version||!Array.isArray(data.data.personas)||
      data.data.personas.some(p=>!p?.mode))))throw Error("未対応のバックアップです");
  return validateImport(data.data);
}
function profiles(s,d=s.draft){
  if(d.personal)return d.personal;
  const c=findChar(s,d),scope=scopeOf(s,d);
  const link=matchingPresets(s,d).find(p=>p.persona);
  // Keep legacy ties and condition counts until this scope uses series or a linked profile.
  const ranked=link||s.personas.some(p=>p.auto&&p.series&&scopeRank(p,scope));
  let chosen=s.personas.find(p=>p.id===s.defaultPersona),best=0;
  for(const p of s.personas){
    if(!p.auto||!scopeRank(p,scope))continue;
    const rank=ranked?scopeRank(p,scope):scopeKeys.filter(k=>p[k]).length;
    if(rank>best){chosen=p;best=rank}
  }
  if(link&&(link.id===d.preset||scopeRank(link,scope)>=best)){
    chosen=s.personas.find(p=>p.id===link.persona)||chosen;
  }
  return resolvePersona(s,chosen,c?.work);
}
function notesFor(s){
  const c=findChar(s);
  return s.notes.filter(n=>n.enabled&&(!n.char||n.char===c?.id)&&(!n.work||n.work===c?.work)&&
    (!n.world||n.world===s.world)&&(!n.stage||n.stage===s.stage));
}
// Old backups and book snapshots can still contain prose in heightText.
function promptHeight(c){
  const text=String(c.heightText??"").trim();
  if(/^約?\d+(?:\.\d+)?(?:〜\d+(?:\.\d+)?)?cm超?$/.test(text))return text;
  if(text.startsWith("不明"))return "";
  if(Number.isFinite(c.heightCm)&&c.heightCm>0){
    const range=text.match(/^約?\d+(?:\.\d+)?〜\d+(?:\.\d+)?cm/);
    return range?.[0]||(text.startsWith("約")?"約":"")+c.heightCm+"cm";
  }
  return "";
}
function compose(s){
  const d=s.draft,c=findChar(s),w=SEED.worlds[s.world],p=profiles(s),stage=stageOf(s);
  if(!c)throw Error("キャラを選択してください");
  const chunks=[];
  function add(title,x){if(x?.trim())chunks.push("【"+title+"】\n"+x.trim())}
  const template=s.base.trim(),revision=template===standardBase.trim()?promptRevision:previousBases.get(template);
  // Restoring 0.2.6 keeps the current voice and relationship wording.
  const legacyConditions=["0.2.2","0.2.3","0.2.4","0.2.5"].includes(revision);
  add("キャラ",c.name);
  add("作品",c.work);add("部・シリーズ",canonLabel(c.series));
  add("身長",promptHeight(c));
  const f=recipe(s);
  addFormat(f,add,legacyConditions);
  add("世界観",w.label+"　"+w.prompt);
  if(stage){
    const stockStage=SEED.stages.find(t=>t.id===stage.id);
    const content=stockStage?.body===stage.body&&f.age==="原作年齢"
      ?stage.body.replace("成人設定を保ち、","年齢を変えず、必要なら見学などで参加させ、"):stage.body;
    add("舞台・"+stage.title,content);
  }
  for(const k of fields)add(labels[k],d[k]);
  add("風習と舞台",settingNote(s,c,d));
  add(legacyConditions?"関係の推移":"関係性の補足",timeline(d.relationship,d.situation,legacyConditions));
  if(Object.hasOwn(openIdeas,d.extra))add("発想の方向",openIdeas[d.extra]);
  add("物語に織り込むひとひねり",d.twist);add("補助シチュ",d.sub);
  const profileLabel=revision&&!["0.2.2","0.2.3"].includes(revision)?"夢主設定・人物資料":"夢主設定";
  add(profileLabel,p.common);
  add("作品別の"+profileLabel+"・"+c.work,p.work);
  for(const n of notesFor(s))add((n.char?"キャラカルテ":"補足設定")+"・"+n.title,n.body);
  add("文章の好み",f.style??s.style);add("執筆の補足",f.direction);add("今回だけの追加指定",d.free);add("越えない一線・本文で避ける要素",unique([s.avoid,f.exclude].filter(Boolean)).join("\n"));
  const conditions=chunks.join("\n\n");
  const plain="Markdownの見出し（#）、太字（**）、箇条書き、水平線、コードブロックは使わないでください。";
  let base=s.base;
  if(s.wrap){
    base=base.replaceAll(SEED.wrap,"");
    const format="二行目以降に、完成稿の本文のみを装飾のないプレーンテキストで出力してください。Markdownの見出し、太字、箇条書き、水平線、コードブロックは使わないでください。";
    const rule=base.includes(format)?format:plain;
    base=base.includes(rule)?base.replace(rule,SEED.wrap):base.replaceAll("コードブロックは使わないでください。","装飾は使わないでください。")+"\n\n"+SEED.wrap;
  }
  let inserted=false;
  let prompt=base.replace(/\{\{ここにキャラクター・作品・関係性・シチュエーション・雰囲気・追加条件・夢主設定などを挿入\}\}|（ここに今回の条件が入ります）/g,()=>{
    if(inserted)return "";
    inserted=true;
    return conditions;
  });
  if(!inserted)prompt+="\n\n"+conditions;
  return [prompt,assists[s.model]].filter(Boolean).join("\n\n").trim();
}
// Match only previously published phrases. Never rewrite arbitrary prose.
const roleExtras=new Map([
  ["夢主が相手の気遣いを素直に受け入れる","夢主がキャラの気遣いを素直に受け入れる"],
  ["何気ない気遣いの積み重ねから、夢主が相手の好意に気づく","何気ない気遣いの積み重ねから、夢主がキャラの好意に気づく"],
  ["夢主が相手のためにしたことを、自分からは明かさない","夢主がキャラのためにしたことを、自分からは明かさない"],
  ["キャラが相手の分まで喜んでから我に返る","キャラが夢主の分まで喜んでから我に返る"]
]);
function reviseCandidate(k,x,revision){
  const label=revision?x:revisedLabel(k,x);
  if(k==="relationship")return dreamBond(label,revision);
  if(k==="extra")return roleExtras.get(label)??label;
  return label;
}
function reviseDraft(d,revision){
  for(const k of fields)d[k]=reviseCandidate(k,d[k],revision);
  if(!revision&&twistChanges.has(d.twist))d.twist=twistChanges.get(d.twist);
  if(roleTwists.has(d.twist))d.twist=roleTwists.get(d.twist);
  if((revision??0)<2&&d.personal?.common===legacyHero)d.personal={...d.personal,common:SEED.hero};
}
function reusableDraft(snap){
  const d={...snap.draft};
  if(snap.wordingRevision!==wordingRevision)reviseDraft(d,snap.wordingRevision);
  return d;
}
function upgradeWording(s){
  if(s.wordingRevision===wordingRevision)return;
  if((s.wordingRevision??0)<2&&!s.heroBlocks)s.hero=dreamProfile(s.hero);
  for(const stage of s.stages){
    const stock=SEED.stages.find(t=>t.id===stage.id);
    if(stock&&stage.body===stock.body.replace("夢主やキャラを指定なく","夢主や相手を指定なく")
      .replace("生贄、キャラの所有物","生贄、相手の所有物"))stage.body=stock.body;
  }
  for(const k of s.wordingRevision?["relationship","extra"]:fields){
    const update=x=>reviseCandidate(k,x,s.wordingRevision);
    s.pools[k]=unique(s.pools[k].map(update));
    const prefs=s.prefs[k];
    if(!prefs)continue;
    for(const before of Object.keys(prefs)){
      const after=update(before);
      if(before===after)continue;
      prefs[after]??=prefs[before];
      delete prefs[before];
    }
  }
  reviseDraft(s.draft,s.wordingRevision);
  s.wordingRevision=wordingRevision;
}
function snapshot(s,d=s.draft){
  return {wordingRevision:s.wordingRevision,draft:copy(d),profile:copy(profiles(s,d)),format:copy(recipe(s,d)),world:s.world,stage:s.stage,locks:copy(s.locks),character:copy(findChar(s,d)),time:Date.now()};
}
// Published snapshots are immutable. Resolve a merged ID only when reusing it.
const removedIds=new Set(CAST_V3.removed);
const replacement=key=>Object.hasOwn(CAST_V3.aliases,key)?CAST_V3.aliases[key]:key;
function canRestore(s,snap){
  const key=snap.draft.character;
  return removedIds.has(key)?s.cast.some(c=>c.id===replacement(key)):!!(findChar(s,snap.draft)||snap.character?.id);
}
function restore(s,snap){
  const d=copy(reusableDraft(snap));
  if(!canRestore(s,snap))throw Error("この条件に対応するキャラは登録されていません");
  d.character=replacement(d.character);
  if(!findChar(s,d))s.cast.push({tags:[],...copy(snap.character)});
  delete d.preset;
  delete d.recipe;
  checkTwist(d);
  s.draft=d;s.stage=snap.stage||"";s.locks=copy(snap.locks);
  s.world=stageOf(s)?.worldMode||snap.world;
  if(snap.format&&JSON.stringify(snap.format)!==JSON.stringify(recipe(s)))d.recipe=copy(snap.format);
  if(snap.profile){
    const profile=copy(snap.profile);
    if((snap.wordingRevision??0)<2)profile.common=dreamProfile(profile.common);
    if(JSON.stringify(profiles(s))!==JSON.stringify(profile))d.personal=profile;
  }
}
// Apply only this release's changes once, including to pre-revision-2 backups.
function refreshCast(s){
  if(s.castRevision>=castRevision)return s;
  const {rename,height,resume,added}=CAST_V3;
  const stock=new Map(CAST.map(c=>[c.id,c]));
  // A partial backup may have only the obsolete copy of a merged character.
  const merged=s.cast.filter(c=>Object.hasOwn(CAST_V3.aliases,c.id)).map(c=>replacement(c.id));
  s.cast=s.cast.filter(c=>!removedIds.has(c.id));
  for(const id of merged)if(stock.has(id)&&!s.cast.some(c=>c.id===id))s.cast.push(copy(stock.get(id)));
  for(const c of s.cast){
    const next=stock.get(c.id);
    if(!next)continue;
    if(rename.includes(c.id))c.name=next.name;
    if(resume.includes(c.id))c.archived=false;
    if(height.includes(c.id)||(c.heightStatus!=="custom"&&c.heightCm===next.heightCm)){
      c.heightText=next.heightText;c.heightCm=next.heightCm;
      delete c.heightSource;delete c.heightStatus;
    }
  }
  for(const id of added){
    const c=stock.get(id);
    if(c&&!s.cast.some(x=>x.id===id||x.work===c.work&&x.name===c.name))s.cast.push(copy(c));
  }
  // Never broaden a deleted character's personal settings to the entire cast.
  for(const item of [...s.notes,...s.personas,...s.presets])if(item.char)item.char=replacement(item.char);
  s.draft.character=replacement(s.draft.character);
  if(!findChar(s)){
    const fallback=s.cast.find(c=>c.id===openingDraft.character&&!c.archived)??s.cast.find(c=>!c.archived)??s.cast[0];
    s.draft.character=fallback.id;
    resetCharacterSettings(s.draft);
    s.locks.character=false;
  }
  s.castRevision=castRevision;
  return s;
}
function migrate(old){
  const s=initial();
  if(!Array.isArray(old.characters)||!old.characters.length)throw Error("キャラ一覧のないバックアップです");
  s.castRevision=1;delete s.encounterRevision;delete s.promptRevision;delete s.wordingRevision;
  s.cast=old.characters.map(c=>({tags:[],...c}));
  for(const k of fields)if(Array.isArray(old.pools?.[k]))s.pools[k]=old.pools[k];
  s.hero=old.protagonistProfile??SEED.hero;s.byWork=old.workProtagonistProfiles||copy(SEED.byWork);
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
  if(!s||!validSnap(s)||!str(s.base)||!Object.hasOwn(targets,s.model)||!s.filter?.categories||!s.byWork||!Object.values(s.byWork).every(str)||!str(s.style)||
    ![s.cast,s.stages,s.notes,s.books,s.history,s.templates].every(Array.isArray)||!findChar(s)||
    !s.cast.every(c=>c&&str(c.name)&&str(c.id)&&Array.isArray(c.tags)&&c.tags.every(str))||
    !fields.every(k=>Array.isArray(s.pools?.[k])&&s.pools[k].every(str))||
    !s.stages.every(t=>t&&str(t.title)&&str(t.body)&&Object.hasOwn(SEED.worlds,t.worldMode))||
    !s.notes.every(n=>n&&str(n.title)&&str(n.body))||
    !s.templates.every(t=>str(t?.base))||!s.history.every(validSnap)||!s.books.every(b=>str(b?.name)&&str(b.body)&&str(b.prompt)&&validSnap(b.snap)))fail();
  s.presets??=[];s.personas??=[];s.defaultPersona??="";s.prefs??={};s.avoid??="";
  const record=v=>v&&typeof v==="object"&&!Array.isArray(v);
  if(!str(s.avoid)||!str(s.defaultPersona)||!Array.isArray(s.personas)||
    new Set(s.personas.map(p=>p.id)).size!==s.personas.length||
    !s.personas.every(p=>p&&str(p.id)&&p.id&&str(p.name)&&str(p.body)&&typeof p.auto==="boolean"&&
      ["char","work","world","stage"].every(k=>str(p[k]))&&str(p.series??"")&&(!p.series||p.work))||
    !record(s.prefs)||!Object.entries(s.prefs).every(([k,map])=>fields.includes(k)&&record(map)&&Object.values(map).every(v=>["fav","rest"].includes(v))))fail();
  validateProfiles(s,fail);
  if(!Array.isArray(s.presets)||!s.presets.every(validPreset)||
    new Set(s.presets.map(p=>p.id)).size!==s.presets.length||
    s.presets.some(p=>p.persona&&!s.personas.some(x=>x.id===p.persona)))fail();
  if(s.format==null){
    const stock=stockPools();
    for(const k of ["relationship","extra"])if(JSON.stringify(s.pools[k])===JSON.stringify(SEED.pools[k]))s.pools[k]=stock[k];
    s.format=defaults();
  }
  for(const x of [s,...s.history,...s.books.map(b=>b.snap)]){
    if(x.draft.bondPins!=null&&(!Array.isArray(x.draft.bondPins)||
      !x.draft.bondPins.every(k=>bondKeys.includes(k)&&bondParts(x.draft.relationship)?.[k])))fail();
    if(!str(x.draft.preset??""))fail();
    if(x.profile&&(!str(x.profile.common)||!str(x.profile.work)))fail();
    for(const f of [x.format,x.draft.recipe])if(f!=null&&(!validFormat(f)||!["style","direction","exclude"].every(k=>str(f[k]??""))))fail();
  }
  upgradeBonds(s);
  upgradeWording(s);
  upgradeEncounters(s);
  checkTwist(s.draft);
  if(s.promptRevision!==promptRevision){
    // A different shipped text on a versioned install can be an intentional rollback.
    // Legacy backups have no revision, so match those by text alone.
    const previous=previousBases.get(s.base.trim());
    if(previous&&(s.promptRevision==null||s.promptRevision===previous)){
      s.templates.unshift({base:s.base,time:Date.now()});
      s.base=standardBase;
    }
    s.promptRevision=promptRevision;
  }
  refreshCast(s);
  compose(s);
  return s;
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
