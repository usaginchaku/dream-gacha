"use strict";
// WebKit may ignore the viewport limits. Cancel pinch gestures only on touch devices.
if(navigator.maxTouchPoints>1){
  const stopPinch=e=>{
    if(e.cancelable && (!e.touches || e.touches.length>1))e.preventDefault();
  };
  for(const type of ["gesturestart","gesturechange","touchstart","touchmove"]){
    document.addEventListener(type,stopPinch,{passive:false,capture:true});
  }
}
const icons={
more:"M4 11a1 1 0 1 1 0 2 1 1 0 1 1 0-2Zm8 0a1 1 0 1 1 0 2 1 1 0 1 1 0-2Zm8 0a1 1 0 1 1 0 2 1 1 0 1 1 0-2Z",
eye:"M2 12Q12-4 22 12 12 28 2 12ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0Z",
wand:"M3 18 16 5l3 3L6 21zM12 9l3 3M6 2v6M3 5h6M19 14v6m-3-3h6",
spark:"M10 3Q10.8 11.2 18 12Q10.8 13 10 21Q9 13 2 12Q9 11 10 3ZM19 2v6m-3-3h6M19 16v5m-2.5-2.5h5",
user:"M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2c0-7 16-7 16 0v2",
users:"M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM2 21v-2c0-7 15-7 15 0v2M17 3q6 4 0 8M19 15q4 1 3 6",
book:"M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15",
gear:"M10 2h4l.6 2.6 2.3 1.2 2.6-.8 2 3.5-2 2v3l2 2-2 3.5-2.6-.8-2.3 1.2L14 22h-4l-.6-2.6-2.3-1.2-2.6.8-2-3.5 2-2v-3l-2-2 2-3.5 2.6.8 2.3-1.2ZM16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
down:"m6 9 6 6 6-6",right:"m9 6 6 6-6 6",back:"m15 6-6 6 6 6",close:"m6 6 12 12M6 18 18 6",
globe:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20Z",
filter:"M3 6h3m4 0h11M3 18h3m4 0h11M3 12h11m4 0h3M10 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm8 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm-8 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z",
cards:"M7 7h14v14H7zM3 16V3h13M14 10v8m-4-4h8",
history:"M3 4v6h6M3 10a9 9 0 1 1 1 7M12 7v5l3 2",
bookmark:"M6 3h12v18l-6-4-6 4Z",heart:"M12 21C-6 10 5-2 12 7 19-2 30 10 12 21Z",
scene:"M3 4h18v16H3zM3 17l5-5 4 4 3-3 6 6M17 9a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z",
moon:"M20.8 15A9.5 9.5 0 0 1 9 3a9.5 9.5 0 1 0 11.8 12ZM17 3v7m-3.5-3.5h7",
pen:"m4 16-1 5 5-1L21 7l-4-4ZM14 6l4 4",lock:"M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 15v2",
unlock:"M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0M12 15v2",
roll:"M20 5v6h-6M4 19v-6h6M20 11A8 8 0 0 0 5 8m-1 5a8 8 0 0 0 15 3",
copy:"M9 8h12v13H9zM15 5V3H3v13h3",file:"M5 2h9l5 5v15H5zM14 2v6h5M9 12h6M9 16h6",
check:"m4 12 5 5L20 6",plus:"M12 4v16M4 12h16",star:"m12 2 3 6.4 7 1-5 5 1 7-6-3.3-6 3.3 1-7-5-5 7-1Z",
trash:"M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"
};
const $=s=>document.querySelector(s);
const esc=x=>String(x??"").replace(/[<>&"']/g,c=>"&#"+c.charCodeAt(0)+";");
const icon=(n,fill=false)=>n?'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="'+(fill?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[n]+'"/></svg>':"";
const btn=(a,t,i="",cls="border",v="")=>'<button data-act="'+a+'" data-id="'+esc(v)+'" class="'+cls+'">'+icon(i)+esc(t)+'</button>';
const ib=(a,t,i,v="",on=false,disabled=false)=>'<button '+(disabled?"disabled ":"")+'data-act="'+a+'" data-id="'+esc(v)+'" aria-label="'+esc(t)+'" title="'+esc(t)+'" class="icon '+(on?"on":"")+'">'+icon(i,on&&i==="star")+'</button>';
const entry=(a,t,sub,i="",v="")=>'<button class="entry" data-act="'+a+'" data-id="'+esc(v)+'">'+icon(i)+'<div class="grow">'+esc(t)+(sub?'<small>'+esc(sub)+'</small>':'')+'</div>'+icon("right")+'</button>';
function area(key,t,x="",r=3,ph="",action=""){
  const label='<label for="'+key+'">'+esc(t)+'</label>';
  const heading=action?'<div class="flex spread">'+label+action+'</div>':label;
  return heading+'<textarea rows="'+r+'" id="'+key+'" placeholder="'+esc(ph)+'">'+(String(x).startsWith("\n")?"\n":"")+esc(x)+'</textarea>';
}
const input=(key,t,val="",ph="",type="text")=>(t?'<label for="'+key+'">'+esc(t)+'</label>':'')+'<input id="'+key+'" type="'+type+'" value="'+esc(val)+'" placeholder="'+esc(ph)+'" aria-label="'+esc(t||ph)+'">';
const opts=(pairs,x)=>pairs.map(([v,t])=>'<option value="'+esc(v)+'" '+(v===x?"selected":"")+'>'+esc(t)+'</option>').join("");
const select=(key,t,pairs,x="")=>(t?'<label for="'+key+'">'+esc(t)+'</label>':'')+'<select id="'+key+'" aria-label="'+esc(t||key)+'">'+opts(pairs,x)+'</select>';
const check=(key,t,on)=>'<label class="line"><input type="checkbox" id="'+key+'" '+(on?"checked":"")+'>'+esc(t)+'</label>';
const val=k=>$("#"+k).value.trim();
const stack=html=>'<div class="stack">'+html+'</div>';
const hint=t=>'<p class="hint">'+esc(t)+'</p>';
const main=(a,t,i="check",v="")=>btn(a,t,i,"mainbtn",v);
const chip=(a,t,v,on)=>btn(a,t,"","chip"+(on?" on":""),v);
const date=n=>new Date(n).toLocaleString("ja-JP",{month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"});
const dlg=$("#dialog"),body=$("#body"),toast=$("#toast");
let s,timer,route=[],context={},edited=null,loading=true;
const actions={};
document.querySelectorAll("[data-icon]").forEach(e=>e.outerHTML=icon(e.dataset.icon));
$("#back").innerHTML=icon("back");$("#close").innerHTML=icon("close");
function message(t){
  (dlg.open?dlg:document.body).append(toast);
  toast.textContent=t;toast.className="show";clearTimeout(timer);
  timer=setTimeout(()=>toast.className="",2600);
}
// A suspended tab can lose its IndexedDB connection. Use one handle per
// transaction, and never reload old state while retrying a pending write.
let storageReady=false;
// Keep the token outside state so old saves need no migration and JSON stays portable.
let saveToken;
class StaleSaveError extends Error {
  constructor(){super("別のタブで更新されました。この画面の変更は未保存です。必要な入力を控えて再読み込みしてください")}
}
let writeQueue=Promise.resolve();
function transactionOnce(data){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open("yumegacha.starlit",1);
    const closed=()=>new DOMException("Connection closed","InvalidStateError");
    req.onupgradeneeded=()=>req.result.createObjectStore("data");
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
      const db=req.result;
      db.onclose=()=>reject(closed());
      try{
        const read=data===undefined;
        const tx=db.transaction("data",read?"readonly":"readwrite");
        const store=tx.objectStore("data");
        // Compare and write in one transaction. Publish the new token only on commit.
        const token=store.get("saveToken");
        const op=read?store.get("state"):null;
        let next,writeError,stale=false;
        if(!read){
          next=crypto.getRandomValues(new Uint32Array(4)).join("-");
          token.onsuccess=()=>{
            stale=token.result!==saveToken;
            if(stale)return;
            try{
              store.put(data,"state");
              store.put(next,"saveToken");
            }catch(error){
              writeError=error;
              tx.abort();
            }
          };
        }
        tx.oncomplete=()=>{
          db.close();
          if(stale)return reject(new StaleSaveError());
          if(!read)saveToken=next;
          else if(!storageReady)saveToken=token.result;
          resolve(op?.result);
        };
        tx.onabort=()=>{db.close();reject(writeError||tx.error||closed())};
      }catch(error){
        db.close();
        reject(error);
      }
    };
  });
}
async function transact(data){
  try{return await transactionOnce(data)}
  catch(error){
    if(!["InvalidStateError","AbortError","UnknownError"].includes(error?.name))throw error;
    return transactionOnce(data);
  }
}
async function storeState(data=s){
  if(!storageReady)throw Error("一時モードです。設定のデータ管理から書き出してください");
  // Snapshot at click time and keep retries in order, even on rapid toggles.
  const state=structuredClone(data);
  const pending=writeQueue.then(()=>transact(state));
  writeQueue=pending.catch(()=>{});
  try{await pending}
  catch(error){
    if(error instanceof StaleSaveError)throw error;
    if(error?.name==="QuotaExceededError")throw Error("保存できません。端末の空き容量を確認してください");
    throw Error("保存できませんでした。再度お試しください。続く場合はデータ管理から書き出してください");
  }
}
function commit(changed=[]){render(changed);storeState().catch(e=>message(e.message))}
function showSaved(){
  const button=$('.options [data-act="save"]');
  const prompt=s.books.length?currentPrompt():null;
  const saved=s.books.some(b=>b.prompt===prompt);
  button.classList.toggle("saved",saved);
  button.title=saved?"本棚に保存済み・別の記録を追加":"本棚に保存";
  button.setAttribute("aria-label",saved?button.title:"保存");
}
function render(changed=[]){
  resetCopy();
  showSaved();
  const locked=keys.every(k=>s.locks[k]);
  $(".draws").classList.toggle("locked",locked);
  for(const b of document.querySelectorAll(".draws button"))b.disabled=locked;
  const c=findChar(s);
  $("#world").textContent=stageOf(s)?.title||SEED.worlds[s.world].label;
  $('[data-act="filters"]').classList.toggle("on",Object.values(s.filter).some(v=>typeof v==="object"?Object.values(v).some(Boolean):v));
  $("#rows").innerHTML=keys.map((k,i)=>{
    const lock=!!s.locks[k],t=labels[k];
    const content=i?'<span class="condition">'+esc(s.draft[k]||"指定なし")+'</span>':'<strong>'+esc(nameOf(c))+'</strong>'+workCaption(c);
    const mark=icon(["user","heart","scene","moon","spark"][i]);
    const color=["#e0baff","#ffb5d0","#9ccfff","#ffdb96","#99e6df"][i];
    return '<div class="row '+(lock?"fixed":"")+'" style="--color:'+color+'">'+
      '<button data-act="pick" data-id="'+k+'" class="rowEdit" aria-label="'+esc(t+" "+(i?s.draft[k]||"指定なし":nameOf(c)+" "+workOf(c)))+'" title="'+t+'を編集">'+
      '<span class="medal">'+mark+'</span><span class="sr">'+t+' </span>'+
      '<span class="value '+(changed.includes(k)?"rolled":"")+'">'+content+'</span>'+icon("right")+'</button>'+
      '<div class="rowtools">'+ib("lock",t+(lock?"の固定を解除":"を固定"),lock?"lock":"unlock",k,lock)+
      ib("reroll",t+"を引き直す","roll",k,false,lock)+'</div></div>';
  }).join("");
  fitRows();
  const twist=s.draft.twist;
  $('[data-act="twist"]').classList.toggle("on",!!twist);
  $('.tools [data-act="extra"]').classList.toggle("on",!!(s.draft.free||s.draft.sub));
  const preview=$('.tools [data-act="prompt"]');
  preview.classList.toggle("attention",!!conflict());
  preview.title=conflict()||"内容を確認";
  $('[data-act="menu"]').classList.toggle("custom",!!(s.draft.personal||notesFor(s).length));
}
function menu(){
  modal("メニュー",'<div class="menuGrid">'+
    btn("shelf","本棚","book")+btn("manage","キャラ管理","users")+btn("settings","設定","gear")+
    '</div><h3>今回の設定</h3>'+stack(entry("profile","夢主設定",profileLabel(),"user")+
    (s.presets.length||s.draft.recipe?entry("oncePreset","執筆プリセット",presetLabel(),"pen"):"")+
    entry("notes","キャラカルテ",nameOf(findChar(s)),"file"))+
    '<p class="hint"><a href="help.html" target="_blank" rel="noopener" class="btn" style="color:inherit;min-height:44px">使い方・よくある質問（別タブ）</a></p>');
}
function conflict(){
  return !fitsScene(s,s.draft.situation,findChar(s))||!fitsScene(s,s.draft.sub,findChar(s))?"世界観とシチュエーションが合わない可能性があります。変更するか、そのまま使えます。":clashes(s.draft)?"関係性とシチュエーションの組み合わせをご確認ください。":"";
}
function modal(title,html,buttons="",back=null){
  if(typeof html!=="string"||typeof buttons!=="string"||(back!==null&&typeof back!=="function"))
    throw Error("画面を開けませんでした。ページを再読み込みしてください");
  context={};route=back;
  $("#modalTitle").textContent=title;
  $("#back").style.display=back?"":"none";
  body.innerHTML=html;$("#actions").innerHTML=buttons;
  if(!dlg.open)dlg.showModal();
  $("#close").focus({preventScroll:true});body.scrollTop=0;
}
dlg.addEventListener("close",showSaved);
// Only ask on user dismissal of an edited form, never on successful save.
function watchEdits(...ids){
  const controls=ids.map(id=>$("#"+id));
  const value=el=>el.type==="checkbox"?el.checked:el.value;
  const originals=controls.map(value);
  context.dirty=()=>controls.some((el,i)=>value(el)!==originals[i]);
}
function canDismiss(){
  return !dlg.inert&&(!context.dirty?.()||confirm("保存していない変更を破棄しますか？"));
}
dlg.addEventListener("cancel",e=>{if(!canDismiss())e.preventDefault()});
async function persistReplacement(data){
  dlg.inert=true;
  try{await storeState(data)}finally{dlg.inert=false}
}
function close(){dlg.close();route=null}
function back(){if(route)route();else close()}
function finish(t){close();commit();if(t)message(t)}
function remember(){
  s.history.unshift(snapshot(s));s.history=s.history.slice(0,50);
}
function applyDraw(d){
  const changed=keys.filter(k=>s.draft[k]!==d[k]);
  remember();s.draft=d;close();commit(changed);
}
function summary(x){
  const d=reusableDraft(x);
  return [nameOf(x.character),d.relationship,d.mood,d.extra,d.twist].filter(Boolean).join("  ·  ");
}
function choices(list,isHistory){
  modal(isHistory?"ガチャ履歴":"3連ガチャ",
    '<div class="stack" style="margin-top:14px">'+(list.map((x,i)=>isHistory&&!canRestore(s,x)?hint(summary(x)+"（登録終了）"):entry("useChoice",reusableDraft(x).situation||"シチュ指定なし",(isHistory?date(x.time)+"　":"")+summary(x),"spark",i)).join("")||hint("ガチャを回すと、ここに前の結果が残ります。"))+'</div>',isHistory?"":main("three","もう一度3連","roll"));
  context.list=list;context.isHistory=isHistory;
}
Object.assign(actions,{
  menu,back:()=>{if(canDismiss())back()},close:()=>{if(canDismiss())close()},
  lock:k=>{
    s.locks[k]=!s.locks[k];commit();
    const active=$('[data-act="lock"][data-id="'+k+'"]');
    active.focus({preventScroll:true});
  },
  roll:()=>applyDraw(draw(s)[0]),reroll:k=>applyDraw(draw(s,k)[0]),
  three:()=>choices(draw(s,null,3).map(d=>snapshot(s,d)),false),history:()=>choices(s.history,true),
  useChoice:i=>{const x=context.list[i];if(!context.isHistory)return applyDraw(x.draft);remember();restore(s,x);finish("条件を戻しました")}
});
document.addEventListener("click",async e=>{
  const button=e.target.closest("[data-act]");
  if(!button||loading||dlg.inert)return;
  try{await actions[button.dataset.act](button.dataset.id,button)}
  catch(err){message(err.message);if(!(err instanceof Error))console.error(err)}
});
dlg.addEventListener("click",e=>{if(e.target===dlg&&!(e.clientX>=dlg.getBoundingClientRect().left&&e.clientX<=dlg.getBoundingClientRect().right&&e.clientY>=dlg.getBoundingClientRect().top&&e.clientY<=dlg.getBoundingClientRect().bottom))actions.close()});
async function init(){
  document.querySelector("main").inert=true;
  try{
    const data=await transact();
    const migrateData=data&&(!data.bondRevision||!data.encounterRevision||data.wordingRevision!==wordingRevision||data.castRevision!==castRevision||data.promptRevision!==promptRevision);
    s=validate(data||initial());
    storageReady=true;
    if(updateOpening(s)||migrateData)storeState().catch(e=>message(e.message));
  }
  catch(err){s=initial();storageReady=false;message("保存データを開けないため一時モードで起動しました")}
  loading=false;document.querySelector("main").inert=false;render();
}
const works=()=>unique(s.cast.map(c=>c.work).filter(Boolean));
const canonPairs=list=>list.map(x=>[x,canonLabel(x)]);
const pairs=list=>list.map(x=>[x,x]);
const workOptions=()=>[["","すべての作品"],...pairs(works())];
const worldOptions=()=>Object.entries(SEED.worlds).map(([v,w])=>[v,w.label]);
const stageOptions=()=>[["","舞台の指定なし"],...s.stages.map(t=>[t.id,t.title])];
const normalize=x=>String(x||"").normalize("NFKC").replace(/[ァ-ヶ]/g,x=>String.fromCharCode(x.charCodeAt(0)-96)).toLowerCase();
const matches=(text,q)=>normalize(q).split(/\s+/).every(x=>normalize(text).includes(x));
function world(){
  const modes=worldOptions().map(([v,t])=>{
    const selected=v===s.world&&!s.stage;
    return btn("setWorld",t,selected?"check":"","border"+(selected?" on":""),v);
  });
  modal("世界観と舞台",'<div class="worldGrid">'+modes.join("")+'</div>'+
    select("stage","舞台",stageOptions(),s.stage)+'<div id="description"></div>',main("setStage","舞台を適用"));
  const show=()=>{const t=s.stages.find(x=>x.id===val("stage"));$('#actions [data-act="setStage"]').disabled=!t&&!s.stage;$("#description").innerHTML=t?hint(t.body.split("\n\n")[1]||t.body):""};
  $("#stage").onchange=show;show();
}
function filters(){
  const f=s.filter;
  modal("ガチャの絞り込み",hint("固定した項目はそのまま残ります。設定は次の抽選から適用されます。")+
    select("work","作品",workOptions(),f.work)+select("series","部・シリーズ",[],f.series)+
    select("tag","キャラのタグ",[["","すべて"],...canonPairs(unique(s.cast.flatMap(c=>c.tags)).sort())],f.tag)+
    '<div class="line"><div class="grow">'+input("min","身長の下限（cm）",f.min,"指定なし","number")+'</div><div class="grow">'+input("max","上限（cm）",f.max,"指定なし","number")+'</div></div>'+
    check("fav","お気に入りのキャラだけ",f.favorites)+'<div id="count" class="gold"></div><h3>カテゴリー</h3>'+
    fields.map(k=>select(k,labels[k],[["","すべて"],...pairs(unique(s.pools[k].map(x=>category(k,x))))],f.categories[k])).join(""),
    btn("resetFilters","リセット","roll")+main("setFilters","適用"));
  const refresh=()=>{
    const ff=readFilter();
    if(context.work!==ff.work){
      $("#series").innerHTML=opts([["","すべて"],...canonPairs(unique(s.cast.filter(c=>!ff.work||ff.work===c.work).map(c=>c.series).filter(Boolean)))],context.work===undefined?f.series:"");
      context.work=ff.work;ff.series=val("series");
    }
    $("#count").textContent="抽選対象　"+candidates(s,"character",ff).length+"人";
  };
  body.querySelectorAll("input,select").forEach(e=>e.oninput=refresh);refresh();
}
function readFilter(){return {work:val("work"),series:val("series"),tag:val("tag"),favorites:$("#fav").checked,min:val("min"),max:val("max"),categories:Object.fromEntries(fields.map(k=>[k,val(k)]))}}
function bondEditor(){
  return '<details id="bondEditor"><summary>関係を細かく決める</summary>'+
    '<div class="flex">'+btn("rollBond","まとめて引く","roll","chip")+
    btn("clearBond","固定以外を外す","","chip")+'</div><div id="bondRows"></div><p class="hint" id="bondPreview" aria-live="polite"></p></details>';
}
function setupBonds(){
  context.pins=new Set(s.draft.bondPins||[]);
  context.parts=bondParts(val("text"));
  $("#text").oninput=()=>{
    const before=context.parts;
    context.parts=bondParts(val("text"));
    for(const k of context.pins)if(context.parts?.[k]!==before?.[k])context.pins.delete(k);
    showBonds();
  };
  showBonds();
}
function showBonds(){
  const {parts,pins}=context;
  $("#bondPreview").textContent=val("text");
  if(!parts){
    $("#bondRows").innerHTML=hint("自由文を残す場合はそのまま反映できます。組み直すには「固定以外を外す」を押してください。");
    return;
  }
  const pool=bondPool(s);
  $("#bondRows").innerHTML=bondKeys.map(k=>{
    const locked=pins.has(k),label=bondLabels[k];
    const options=bondGroups[k].filter(x=>x===parts[k]||!bondConflict({...parts,[k]:x}));
    const selectId="bond-"+k;
    return '<div class="bondRow"><label for="'+selectId+'">'+label+'</label>'+
      '<select id="'+selectId+'" '+(locked?"disabled":"")+'>'+opts([["","指定なし"],...pairs(options)],parts[k]||"")+'</select>'+
      ib("pinBond",label+(locked?"の固定を解除":"を固定"),locked?"lock":"unlock",k,locked,!parts[k])+
      ib("rerollBond",label+"を引き直す","roll",k,false,locked||!bondChoices(s,parts,k,pool).length)+'</div>';
  }).join("");
  for(const k of bondKeys)$("#bond-"+k).onchange=()=>{
    const next={...parts,[k]:val("bond-"+k)};
    if(bondConflict(next)){showBonds();message("先に関連する条件を外してください");return}
    updateBonds(next);
  };
}
function updateBonds(parts){
  context.parts=parts;
  $("#text").value=bondText(parts);
  showBonds();
}
function keepPins(){
  return Object.fromEntries([...context.pins].map(k=>[k,context.parts[k]]));
}
Object.assign(actions,{
  pinBond:k=>{
    if(context.pins.has(k))context.pins.delete(k);else context.pins.add(k);
    showBonds();
  },
  rerollBond:k=>{
    const list=bondChoices(s,context.parts,k);
    if(!list.length)throw Error("ほかの候補がありません");
    const x=weighted(list,x=>s.prefs.relationship?.[x]==="fav"?3:1);
    updateBonds({...context.parts,[k]:x});
  },
  clearBond:()=>{
    const pins=keepPins();
    if(bondConflict(pins))throw Error("先に今の状況の固定を解除してください");
    updateBonds(pins);
  },
  rollBond:()=>{
    if(!context.parts)throw Error("自由文を外してから引いてください");
    const draft={...s.draft,relationship:val("text"),bondPins:[...context.pins]};
    const [next]=draw({...s,draft,locks:{...s.locks,relationship:false}},"relationship");
    context.parts=bondParts(next.relationship);
    $("#text").value=next.relationship;
    showBonds();
  }
});

function pick(k){
  if(k==="character")return characters(false);
  modal(labels[k]+"を編集",area("text","今回の内容",s.draft[k],2,"空欄で指定なし")+check("fixed",k==="relationship"?"関係性を丸ごと固定":"次のガチャでも固定する",s.locks[k])+
    (k==="relationship"?bondEditor():"")+
    '<h3>候補</h3>'+input("query","","","キーワードで検索","search")+
    '<div class="flex" id="category"></div><div class="stack" id="list"></div>',main("setValue","反映する","check",k));
  context.k=k;context.cat=s.filter.categories[k]||"";
  if(k==="relationship")setupBonds();
  watchEdits("text","fixed");
  $("#query").oninput=pickList;pickList();
}
function pickList(){
  const {k,cat}=context;
  const list=s.pools[k];
  $("#category").innerHTML=[["","すべて"],...pairs(unique(list.map(x=>category(k,x))))].map(([v,t])=>chip("cat",t,v,v===cat)).join("");
  $("#list").innerHTML=list.filter(x=>(!cat||category(k,x)===cat)&&matches(x,val("query"))).map(x=>{
    const status=s.prefs[k]?.[x];
    return '<div class="listrow">'+ib("prefer",status==="fav"?"お気に入り解除":"出やすくする","star",x,status==="fav")+
      btn("useText",x,x===s.draft[k]?"check":"","grow"+(x===s.draft[k]?" on":""),x)+
      ib("rest",status==="rest"?"抽選に戻す":"お休み","moon",x,status==="rest")+"</div>";
  }).join("")||hint("該当する候補がありません");
}
function characters(manage,prev={}){
  modal(manage?"キャラ管理":"キャラクターを選ぶ",input("query","",prev.q||"","キャラ名・作品・タグを検索","search")+
    '<div class="line" style="margin-top:10px">'+select("work","",workOptions(),prev.work)+'</div><div id="tabs" class="flex"></div><div id="count" class="hint"></div><div id="list"></div>',
    manage?btn("bulk","一括変更","users")+main("editChar","キャラを追加","plus"):main("random","キャラもおまかせ","roll"));
  context.manage=manage;context.tab=prev.tab||"active";context.limit=prev.limit||50;
  $("#query").oninput=$("#work").onchange=()=>{context.limit=50;charList()};charList();
  body.scrollTop=prev.y||0;
}
function charList(){
  const {manage,tab,limit}=context,q=val("query"),w=val("work");
  $("#tabs").innerHTML=Object.entries({active:"抽選対象",fav:"お気に入り",rest:"お休み"}).map(([v,t])=>chip("charTab",t,v,v===tab)).join("");
  const list=s.cast.filter(c=>(!w||c.work===w)&&(tab==="fav"&&c.favorite&&(manage||!c.archived)||tab==="active"&&!c.archived||tab==="rest"&&c.archived)&&matches([c.name,c.work,canonLabel(c.series),...c.tags.map(canonLabel)].join(" "),q)).sort((a,b)=>Number(b.favorite)-Number(a.favorite)||Number(a.archived)-Number(b.archived));
  context.found=list;
  $("#count").textContent=list.length+"人"+(manage?"":"　選択して固定");
  $("#list").innerHTML=list.slice(0,limit).map(c=>{
    const selected=!manage&&c.id===s.draft.character;
    const favorite=ib("fav",c.favorite?"お気に入りを解除":"お気に入りに追加","star",c.id,c.favorite);
    const info=esc(nameOf(c))+(c.archived&&!manage?' <small>お休み中・選ぶと復帰</small>':'')+'<small>'+esc(workOf(c))+'</small>';
    const current=selected?' aria-current="true"':'';
    const choose='<button class="grow"'+current+' data-act="'+(manage?"editChar":"setChar")+'" data-id="'+esc(c.id)+'">'+
      '<div class="grow">'+info+'</div>'+(manage?"":icon(selected?"check":"right"))+'</button>';
    const archive=manage?btn("archive",c.archived?"戻す":"休ませる","","chip"+(c.archived?" on":""),c.id):"";
    return '<div class="listrow">'+favorite+choose+archive+'</div>';
  }).join("")+
    (list.length>limit?btn("more","さらに表示","down","entry"):list.length?"":tab==="active"?btn("charTab","お休み中のキャラも探す","moon","entry","rest"):hint("該当するキャラはいません。"));
}
function editChar(v){
  const c=s.cast.find(c=>c.id===v)||{tags:[]},prev=context.prev||{work:val("work"),q:val("query"),tab:context.tab,limit:context.limit,y:body.scrollTop};
  const height=promptHeight(c);
  const heightInfo=height&&height!==c.heightCm+"cm"?hint("現在の身長は"+esc(height)+"です。数値を変更すると入力した身長を使います。"):"";
  modal(v?"キャラを編集":"キャラを追加",input("charName","名前",c.name)+input("charWork","作品",c.work||prev.work)+input("charSeries","部・シリーズ",c.series)+input("charHeight","身長（cm）",c.heightCm||"","","number")+heightInfo+input("charTags","タグ（カンマ区切り）",c.tags.join("、"))+check("charFav","お気に入り",c.favorite)+check("charRest","お休み（抽選対象から外す）",c.archived),
   (v?btn("charNotes","カルテ","book","border",v):"")+main("saveChar","保存する","check",v),()=>characters(true,prev));
  context.prev=prev;
  watchEdits("charName","charWork","charSeries","charHeight","charTags","charFav","charRest");
}
function saveChar(v){
  const c=s.cast.find(c=>c.id===v)||{id:id()},height=val("charHeight")===""?null:Number(val("charHeight"));
  if(!val("charName")||!val("charWork"))throw Error("名前と作品を入力してください");
  if($("#charHeight").validity.badInput||height!==null&&(!Number.isFinite(height)||height<=0))throw Error("身長は正の数で入力してください");
  if(c.id===s.draft.character&&(c.work!==val("charWork")||(c.series||"")!==val("charSeries")))resetCharacterSettings(s.draft);
  if(height!==c.heightCm)Object.assign(c,{heightCm:height,heightText:height?height+"cm":"",heightStatus:"custom",heightSource:""});
  Object.assign(c,{name:val("charName"),work:val("charWork"),series:val("charSeries"),tags:unique(val("charTags").split(/[、,，]/).map(x=>x.trim()).filter(Boolean)),favorite:$("#charFav").checked,archived:$("#charRest").checked});
  if(!v)s.cast.unshift(c);
  if(c.archived&&c.id===s.draft.character)s.locks.character=false;
  commit();back();message("キャラを保存しました");
}
Object.assign(actions,{
  world,setWorld:v=>{s.world=v;s.stage="";finish()},
  setStage:()=>{s.stage=val("stage");s.world=stageOf(s)?.worldMode||s.world;finish()},
  filters,resetFilters:()=>{s.filter=defaultFilter();finish("絞り込みを解除しました")},
  setFilters:()=>{const f=readFilter();for(const k of keys)if(!s.locks[k]&&!candidates(s,k,f,s.locks.character?findChar(s):null).length)throw Error(labels[k]+"の候補がありません");s.filter=f;finish("次のガチャから適用します")},
  pick,cat:v=>{context.cat=v;pickList()},
  useText:v=>{
    if(context.pins?.size){
      const p=bondParts(v),pins=keepPins();
      if(!p||Object.keys(pins).some(k=>p[k]&&p[k]!==pins[k])||bondConflict({...p,...pins}))throw Error("先に関係の固定を解除してください");
      v=bondText({...p,...pins});
    }
    $("#text").value=v;actions.setValue(context.k);
  },
  setValue:k=>{
    remember();s.draft[k]=val("text");
    if(k==="relationship"){
      if(context.pins.size)s.draft.bondPins=[...context.pins];else delete s.draft.bondPins;
    }
    checkTwist(s.draft);s.locks[k]=$("#fixed").checked;finish();
  },
  manage:()=>characters(true),charTab:v=>{context.tab=v;context.limit=50;charList()},
  fav:v=>{const c=s.cast.find(c=>c.id===v);c.favorite=!c.favorite;commit();charList()},
  more:()=>{context.limit+=70;charList()},
  archive:v=>{const c=s.cast.find(c=>c.id===v);c.archived=!c.archived;if(c.archived&&v===s.draft.character)s.locks.character=false;commit();charList()},
  bulk:()=>{const list=context.found;const prev={work:val("work"),q:val("query"),tab:context.tab};modal("抽選対象を一括変更",hint("絞り込みに該当する"+list.length+"人に適用します。")+stack(btn("batch","全員出す","users","entry","all")+btn("batch","お気に入りだけ出す","star","entry","fav")+btn("batch","全員お休み","moon","entry","rest")),"",()=>characters(true,prev));context.found=list},
  batch:v=>{context.found.forEach(c=>c.archived=v==="rest"||v==="fav"&&!c.favorite);if(findChar(s).archived)s.locks.character=false;commit();back()},
  editChar,saveChar,
  random:()=>{s.locks.character=false;finish("次のガチャからキャラを抽選します")},
  setChar:v=>{remember();if(v!==s.draft.character)resetCharacterSettings(s.draft);s.draft.character=v;findChar(s).archived=false;s.locks.character=true;finish()}
});
const profileLabel=()=>(s.draft.personal?"今回のみ　":"")+(profiles(s).label||"個別設定");
const scopeLabel=p=>[p.work,canonLabel(p.series),p.char&&(s.cast.find(c=>c.id===p.char)?.name||"未登録キャラ"),
  SEED.worlds[p.world]?.label,s.stages.find(t=>t.id===p.stage)?.title].filter(Boolean).join(" ／ ");
// Editing a label must not silently change an out-of-scope selection to "all".
function scopeOptions(list,value,label=value){
  return value&&!list.some(([v])=>v===value)?[...list,[value,label+"（現在の候補外）"]]:list;
}
function scopeForm(p){
  return check("auto","条件が合うときに自動適用",p.auto)+
    '<div id="conditions">'+select("work","作品",scopeOptions(workOptions(),p.work),p.work)+
    '<div id="seriesBox">'+select("series","部・シリーズ",[])+'</div>'+
    '<details '+(p.char||p.world||p.stage?"open":"")+'><summary>キャラ・世界観・舞台で絞る</summary>'+
    select("char","キャラクター",[])+select("personaWorld","世界観",[["","すべて"],...worldOptions()],p.world)+
    select("stage","舞台",scopeOptions([["","すべて"],...stageOptions().slice(1)],p.stage),p.stage)+'</details></div>';
}
function bindScope(p){
  function chars(selected){
    const work=val("work"),series=val("series");
    const list=s.cast.filter(c=>(!work||c.work===work)&&(!series||c.series===series));
    const choices=[["","すべて"],...list.map(c=>[c.id,nameOf(c)+" ／ "+workOf(c)])];
    const current=s.cast.find(c=>c.id===selected);
    $("#char").innerHTML=opts(scopeOptions(choices,selected,current?nameOf(current):"未登録キャラ"),selected);
  }
  function series(selected){
    const work=val("work");
    const list=work?unique(s.cast.filter(c=>c.work===work).map(c=>c.series).filter(Boolean)):[];
    $("#seriesBox").hidden=!list.length&&!selected;
    $("#series").innerHTML=opts(scopeOptions([["","すべて"],...canonPairs(list)],selected),selected);
  }
  $("#work").onchange=()=>{series("");chars("")};
  $("#series").onchange=()=>chars("");
  series(p.series);chars(p.char);
  const toggle=()=>$("#conditions").hidden=!$("#auto").checked;
  $("#auto").onchange=toggle;toggle();
}
const scopeInputs=["auto","work","series","char","personaWorld","stage"];
function readScope(){
  const p={auto:$("#auto").checked,work:val("work"),series:val("series"),char:val("char"),world:val("personaWorld"),stage:val("stage")};
  if(p.auto&&!scopeKeys.some(k=>p[k]))throw Error("自動適用の条件を選択してください");
  if(p.auto&&p.stage&&p.world&&s.stages.find(t=>t.id===p.stage)?.worldMode!==p.world)throw Error("舞台に合う世界観を選んでください");
  return p;
}
function formatForm(f,inherit=false){
  return (inherit?presetFields:Object.keys(formats)).map(k=>{
    const [title,items]=formats[k];
    const options=pairs([...Object.keys(items),...(k==="age"?[]:["カスタム"])]);
    if(inherit)options.unshift(["","引き継ぐ"]);
    return select(k,title,options,f[k])+(k==="age"?"":'<div id="'+k+'Box">'+input(k+"Text",title+"の指定",f[k+"Text"])+'</div>');
  }).join("");
}
function bindFormat(){
  for(const k of presetFields){
    const toggle=()=>$("#"+k+"Box").hidden=val(k)!=="カスタム";
    $("#"+k).onchange=toggle;toggle();
  }
}
function presetLabel(){
  if(s.draft.recipe)return "復元した文章設定";
  const list=matchingPresets(s);
  return (s.draft.preset?"今回のみ　":"")+(list.map(p=>p.name).join(" ＋ ")||"共通設定");
}
function presets(){
  const active=matchingPresets(s);
  modal("執筆プリセット",hint("項目ごとにキャラ → 部・シリーズ → 作品の順で優先。同じ条件なら上の設定を使います。")+
    stack(s.presets.map(p=>entry("editPreset",p.name,[p.auto?scopeLabel(p):"手動のみ",p.voice,s.personas.find(x=>x.id===p.persona)?.name].filter(Boolean).join("　"),
      active.includes(p)&&!s.draft.recipe?"check":"pen",p.id)).join("")||
      '<div class="box">作品や部に合わせて、文体や夢主を自動で切り替えられます。</div>'),
    main("editPreset","プリセットを追加","plus"),settings);
}
function editPreset(v,duplicate=false){
  const c=findChar(s),key=duplicate?"":v;
  const p=s.presets.find(x=>x.id===v)||{auto:true,work:c.work,series:c.series};
  modal("執筆プリセット",input("nickname","プリセット名",(p.name||"")+(duplicate?"のコピー":""),"空欄なら適用先の名前")+
    scopeForm(p)+formatForm(p,true)+
    select("persona","夢主",[["","自動・標準を引き継ぐ"],...s.personas.map(x=>[x.id,x.name])],p.persona)+
    (!s.personas.length?hint("「設定 → 夢主設定」で作ったプロフィールを選べます。"):"")+
    check("replaceStyle","「文章の好み」を上書き",p.style!=null)+
    (s.style?hint("共通の好みが文体より優先されます。上書きをオンにして空欄にすると外せます。"):"")+
    '<div id="styleBox">'+area("style","この設定での文章の好み",p.style,3,"空欄で共通の好みを外す")+'</div>'+
    '<details '+(p.direction||p.exclude?"open":"")+'><summary>執筆の補足・避けたい要素</summary>'+
    area("direction","執筆の補足",p.direction,3)+area("exclude","共通の禁止事項に追加",p.exclude,2)+'</details>',
    (key?btn("removePreset","削除","trash","danger",key)+btn("clonePreset","複製","copy","border",key):"")+main("savePreset","保存","check",key),presets);
  bindScope(p);bindFormat();
  const toggle=()=>$("#styleBox").hidden=!$("#replaceStyle").checked;
  $("#replaceStyle").onchange=toggle;toggle();
  watchEdits("nickname",...scopeInputs,...presetFields.flatMap(k=>[k,k+"Text"]),"persona","replaceStyle","style","direction","exclude");
}
function oncePreset(){
  modal("今回の執筆プリセット",hint("選んだ項目を優先します。次の全体抽選かキャラ変更で自動に戻ります。")+
    stack(entry("choosePreset","自動に戻す","",!s.draft.preset&&!s.draft.recipe?"check":"roll")+
      s.presets.map(p=>entry("choosePreset",p.name,p.voice,p.id===s.draft.preset?"check":"pen",p.id)).join("")),
    btn("presets","管理","gear"),menu);
}
Object.assign(actions,{
  presets,oncePreset,editPreset:v=>editPreset(v),clonePreset:v=>{if(canDismiss())editPreset(v,true)},
  choosePreset:v=>{
    delete s.draft.recipe;
    if(v)s.draft.preset=v;else delete s.draft.preset;
    finish(presetLabel());
  },
  savePreset:v=>{
    const p={id:v||id(),...readScope(),persona:val("persona")};
    p.name=val("nickname")||scopeLabel(p);
    if(!p.name)throw Error("名前を入力してください");
    for(const k of presetFields){
      if(val(k))p[k]=val(k);
      if(p[k]==="カスタム")p[k+"Text"]=val(k+"Text");
    }
    if($("#replaceStyle").checked)p.style=val("style");
    for(const k of ["direction","exclude"])if(val(k))p[k]=val(k);
    if(!validPreset(p))throw Error("カスタムの内容を入力してください");
    if(!p.persona&&p.style==null&&!p.direction&&!p.exclude&&!presetFields.some(k=>p[k]))throw Error("文体や夢主などをひとつ選んでください");
    if(v)s.presets[s.presets.findIndex(x=>x.id===v)]=p;else s.presets.push(p);
    commit();presets();
  },
  removePreset:v=>{
    if(!confirm("このプリセットを削除しますか？"))return;
    s.presets=s.presets.filter(x=>x.id!==v);
    if(s.draft.preset===v)delete s.draft.preset;
    commit();presets();
  }
});

async function saveProfiles(data){
  validateProfiles(data,()=>{throw Error("夢主設定の項目と差分をご確認ください")});
  await persistReplacement(data);
  Object.assign(s,data);
  if(data.heroBlocks)delete s.hero;
  render();
}
function commonEditor(){
  const blocks=context.blocks,host=$("#commonEditor");
  const simple=blocks.length===1&&!blocks[0].title&&!context.expanded;
  host.innerHTML=blocks.map((b,i)=>{
    const field=area(i?"common"+i:"common",simple?"共通の夢主設定":"本文",b.body,simple?7:3);
    const control=(op,t)=>btn("changeBlock",t,"","chip",op+":"+i);
    const buttons=(simple?control("expand","見出しをつける"):"")+control("split","改行で分ける")+
      (i?control("up","↑ 上へ"):"")+(i<blocks.length-1?control("down","↓ 下へ"):"")+
      (blocks.length>1?control("remove","削除"):"");
    return '<div class="'+(simple?"":"box")+'">'+(simple?"":input("heading"+i,"項目 "+(i+1)+" の見出し（任意）",b.title,"例　年齢"))+
      (b.inline?'<small>前の項目から改行せずに続けます</small>':"")+field+'<small id="lineHint'+i+'"></small><div class="flex">'+buttons+'</div></div>';
  }).join("")+btn("changeBlock","項目を追加","plus","chip","add");
  blocks.forEach((b,i)=>{
    const field=$(i?"#common"+i:"#common"),used=blockUsers(s,b.id);
    const explain=()=>{
      const count=profilePieces(field.value,"lines").length;
      $("#lineHint"+i).textContent=used.length?
        used.map(p=>p.name).join("、")+" では変更・除外中です。この項目の編集は反映されません。個別プロフィールで連動を戻せます。":
        count>1?"改行で "+count+" 項目に分けられます。":"";
    };
    field.oninput=explain;
    explain();
  });
}
function readBlocks(){
  return context.blocks.map((b,i)=>({...b,title:$("#heading"+i)?.value.trim()??b.title,body:$(i?"#common"+i:"#common").value}));
}
function changeBlock(v){
  const [op,n]=v.split(":"),i=Number(n),list=readBlocks(),block=list[i];
  let focus=i;
  if(op==="remove"||op==="split"){
    const used=blockUsers(s,block.id);
    if(used.length)throw Error(used.map(p=>p.name).join("、")+" で変更・除外中です。分割は個別プロフィールから、削除は「引き継ぐ」に戻してから行ってください");
  }
  if(op==="expand")context.expanded=true;
  if(op==="add")focus=list.push({id:id(),title:"",body:""})-1;
  if(op==="remove"){
    if(list.length===1||!confirm("共通の項目を削除しますか？ 引き継ぎ中のプロフィールからも外れます。"))return;
    list.splice(i,1);
    if(!block.inline&&list[i]?.inline)delete list[i].inline;
    focus=Math.min(i,list.length-1);
  }
  if(op==="split"){
    const parts=splitBlock(block);
    if(parts.length<2)throw Error("分けたい位置に改行を入れてください");
    list.splice(i,1,...parts);
  }
  if(op==="up"||op==="down"){
    focus=i+(op==="up"?-1:1);
    // Line breaks belong to positions when swapping two adjacent items.
    const other=list[focus],inline=block.inline;
    if(other.inline)block.inline=true;else delete block.inline;
    if(inline)other.inline=true;else delete other.inline;
    list.splice(focus,0,...list.splice(i,1));
  }
  context.blocks=list;
  commonEditor();
  ($("#heading"+focus)||$("#common")).focus();
}
function standardProfile(selected){
  modal("標準の夢主設定",hint("文章を貼り付けたら「改行で分ける」で行ごとに変更できます。個別プロフィールからも分けられます。")+
    '<div id="commonEditor" class="stack"></div><details><summary>作品別の設定</summary>'+
    select("work","作品",pairs(works()),selected)+area("personal","作品別の設定",s.byWork[selected]||"",4)+"</details>",
    main("profileSave","保存する"),personas);
  context.blocks=commonBlocks(s);
  context.byWork={...s.byWork};
  context.selected=selected;
  commonEditor();
  context.dirty=()=>JSON.stringify(readBlocks())!==JSON.stringify(commonBlocks(s))||
    Object.entries({...context.byWork,[context.selected]:$("#personal").value}).some(([key,text])=>text!==(s.byWork[key]||""));
  $("#work").onchange=()=>{
    context.byWork[context.selected]=$("#personal").value;
    context.selected=val("work");
    $("#personal").value=context.byWork[context.selected]||"";
  };
}
function previewText(p){
  return [p.common,p.work].filter(x=>x?.trim()).join("\n\n")||"夢主設定の指定なし";
}
function profileMode(p){
  if(p.mode!=="inherit")return "独立";
  const count=Object.keys(p.overrides).length;
  return "共通を継承"+(p.intro?"・冒頭あり":"")+(count?"・変更/除外 "+count+"件":"")+(p.includeWork?"・作品別あり":"");
}
function personas(){
  const row=(v,title,sub)=>'<div class="listrow">'+ib("useDefault","標準に設定","star",v,s.defaultPersona===v)+
    entry(v?"editPersona":"standard",title,sub,"",v)+'</div>';
  modal("夢主設定",(s.draft.personal?'<p class="warning">今回の夢主設定を固定中です。最新の設定を使うには「メニュー → 夢主設定 → 標準に戻す」を選んでください。</p>':"")+hint("★ 標準　／　部別設定や夢主の紐付けがあるとキャラ → 部 → 作品の順。それ以外は条件数の多い順。")+
    row("","共通・作品別","共通 "+commonBlocks(s).length+"項目 ＋ 作品別設定")+
    s.personas.map(p=>row(p.id,p.name,profileMode(p)+(p.auto?" ／ 自動・"+scopeLabel(p):""))).join(""),
    main("editPersona","プロフィールを追加","plus"),settings);
}
function editPersona(v,duplicate=false){
  const p=s.personas.find(x=>x.id===v)||{};
  const key=duplicate?"":v;
  const common=profileText(commonBlocks(s));
  modal("プロフィール",input("nickname","プロフィール名",(p.name||"")+(duplicate?"のコピー":""))+
    select("profileMode","夢主設定",[["standalone","このプロフィールだけを使う"],["inherit","共通設定を引き継ぐ"]],p.mode)+
    '<div id="independent">'+(common.trim()?'<div class="flex">'+btn("copyCommon","共通からコピー","copy","chip")+
      btn("compareCommon","共通と比較して引き継ぐ","","chip")+'</div>':"")+'</div>'+
    '<div id="inheritance"><p id="compareNotice" class="warning"></p>'+
    '<details id="introBox"><summary>共通設定の前に追加（任意）</summary>'+
    area("intro","冒頭",p.intro,3,"名前や出身など、先に伝えたいこと")+
    '<div id="introAction"></div></details>'+
    '<details id="editChanges"><summary id="changeSummary">共通設定の変更・除外</summary>'+
    '<div id="organizeTools"></div><p id="splitNotice" class="warning" role="status"></p>'+
    '<div id="changeFilter">'+check("showInherited","共通項目をすべて表示",false)+'</div>'+
    '<div class="stack" id="changes"></div></details>'+check("includeWork","作品別設定も使う",p.includeWork)+'</div>'+
    '<div id="bioLabel"></div>'+area("bio","本文",p.body,6,"名前・年齢・性格・経歴など自由に")+
    '<details id="profilePreview"><summary>適用後の夢主設定を見る</summary><p id="previewInfo" class="hint"></p><div id="previewText" class="profileText"></div></details>'+
    scopeForm({...p,auto:!duplicate&&p.auto}),
    (key?btn("removePersona","削除","trash","danger",key)+btn("clonePersona","複製","copy","border",key):"")+main("savePersona","保存","check",key),personas);
  bindScope(p);
  context.blocks=commonBlocks(s);
  context.mode=p.mode||"standalone";
  context.profileKey=key;
  bindOverrides(p.overrides||{});
  $("#profileMode").onchange=switchProfileMode;
  $("#showInherited").onchange=updatePreview;
  $("#introBox").open=!!p.intro;
  for(const key of ["intro","bio"])$("#"+key).addEventListener("input",updatePreview);
  for(const key of ["includeWork","work","series","auto","char"])$("#"+key).addEventListener("change",updatePreview);
  updatePreview();
  watchEdits("nickname","intro","bio","profileMode","includeWork",...scopeInputs);
  const dirty=context.dirty,initialEdits=JSON.stringify(readOverrides());
  context.dirty=()=>dirty()||!!context.comparison||!!context.plan||JSON.stringify(readOverrides())!==initialEdits;
}
function bindOverrides(edits,showAll=false){
  $("#showInherited").checked=showAll;
  $("#changes").innerHTML=context.blocks.map((b,i)=>{
    const edit=edits[b.id];
    const split=(method,label)=>btn("splitPersona",label,"","chip",method+":"+i);
    const options=(splitBlockAvailable(b)?split("lines","改行で分ける"):"")+
      (/。(?=[^\n」』])/.test(b.body)?split("sentences","句点で分ける"):"")+
      (b.body.length>1?'<details class="cut"><summary>自分で分ける</summary>'+
        area("cut"+i,"分けたい位置に改行を1つ入れてください",b.body,3)+split("manual","ここで分ける")+'</details>':"");
    return '<details class="box" id="part'+i+'"><summary>'+
      '<small id="status'+i+'"></small><div class="profileText" id="excerpt'+i+'"></div></summary>'+
      '<small class="profileText">共通設定\n'+esc(b.body||"（空欄）")+'</small>'+
      (options?'<div class="flex">'+options+'</div>':"")+
      select("action"+i,b.title||"項目 "+(i+1),[["","引き継ぐ"],["replace","変更する"],["exclude","使用しない"]],edit?.action)+
      '<div id="replacement'+i+'">'+area("changed"+i,"変更後の本文",edit?.body??b.body,3)+
      hint("変更した項目全体が固定されます。")+'</div></details>';
  }).join("");
  context.blocks.forEach((b,i)=>{
    $("#action"+i).onchange=updatePreview;
    $("#changed"+i).oninput=updatePreview;
  });
}
function splitBlockAvailable(b){
  return b.body.split("\n").filter(line=>line.trim()).length>1;
}
function splitPersona(v){
  const edits=readOverrides(),key=context.profileKey;
  if(Object.values(edits).some(e=>e.action==="replace"&&!e.body.trim()))
    throw Error("空の変更欄に入力するか「使用しない」を選んでください");
  const before=profileText(context.blocks,edits);
  let plan={blocks:context.blocks,personas:context.plan?.personas||s.personas,overrides:{...edits}};
  let focus;
  if(v==="organize"){
    // Reverse order keeps the remaining indexes stable. No mutation until all succeed.
    for(let i=context.blocks.length-1;i>=0;i--){
      const b=context.blocks[i],edit=edits[b.id];
      if(edit?.action!=="replace")continue;
      if(splitBlockAvailable(b))plan=planProfileSplit(plan,i,"lines",key);
      else if(b.body===edit.body)delete plan.overrides[b.id];
    }
  }else{
    const [method,n]=v.split(":");
    focus=Number(n);
    plan=planProfileSplit(plan,focus,method==="manual"?{cut:$("#cut"+n).value}:method,key);
  }
  if(profileText(plan.blocks)!==profileText(context.blocks)||profileText(plan.blocks,plan.overrides)!==before)throw Error("元の本文を保てないため分割できません");
  context.plan=plan;
  context.blocks=plan.blocks;
  // Keep newly split pieces available for editing. Organizing shows only differences.
  bindOverrides(plan.overrides,focus!==undefined);
  $("#editChanges").open=true;
  $("#profilePreview").open=true;
  updatePreview();
  if(focus!==undefined)$("#part"+focus).scrollIntoView?.({block:"nearest"});
}
function showOverrides(edits){
  const showAll=$("#showInherited").checked;
  let changed=0,excluded=0,canOrganize=false;
  context.blocks.forEach((b,i)=>{
    const edit=edits[b.id],replace=edit?.action==="replace",exclude=edit?.action==="exclude";
    if(replace){
      changed++;
      canOrganize||=splitBlockAvailable(b)||(!context.plan&&edit.body===b.body);
    }
    if(exclude)excluded++;
    $("#replacement"+i).hidden=!replace;
    const part=$("#part"+i);
    part.hidden=!showAll&&!edit;
    if(part.hidden)part.open=false;
    part.setAttribute("data-state",edit?.action||"inherit");
    const label=exclude?"除外":replace?"変更":"引き継ぐ";
    $("#status"+i).textContent=(b.title?b.title+" ・ ":"")+label+(context.plan&&edit?" ・ 要確認":"");
    $("#excerpt"+i).textContent=(replace?edit.body:b.body)||"（空欄）";
  });
  $("#changeFilter").hidden=!showAll&&changed+excluded===context.blocks.length;
  $("#changeSummary").textContent="共通設定　"+(changed+excluded?"変更 "+changed+"件・除外 "+excluded+"件":"変更なし");
  $("#organizeTools").innerHTML=canOrganize?
    '<div class="flex">'+btn("splitPersona","共通との違いを整理","","chip","organize")+'</div>'+
    hint("変更した項目を改行で分け、一致する行を共通に戻します。保存前に確認できます。"):"";
  if(context.plan){
    const added=context.blocks.length-commonBlocks(s).length;
    $("#splitNotice").textContent=(added?"保存時に共通設定も "+context.blocks.length+" 項目に分かれます。":"")+
      (changed+excluded?"「要確認」を開き、共通に戻す項目は「引き継ぐ」を選んでください。":"すべて共通と連動します。");
  }else $("#splitNotice").textContent="";
}
function readOverrides(){
  const changes={};
  context.blocks.forEach((b,i)=>{
    const action=val("action"+i);
    if(action)changes[b.id]=action==="replace"?{action,body:$("#changed"+i).value}:{action};
  });
  return changes;
}
function personaFields(mode=val("profileMode")){
  const body=$("#bio").value,intro=$("#intro").value;
  if(mode!=="inherit")return {mode,body};
  return {mode,body,...(intro.trim()?{intro}:{}),includeWork:$("#includeWork").checked,overrides:readOverrides()};
}
// Only move a whole paragraph on request. A single line break can belong to it.
function firstParagraph(text){
  const start=text.search(/\S/);
  if(start<0)return {first:text,rest:""};
  const gap=/\n(?:[ \t　]*\n)+/.exec(text.slice(start));
  if(gap){
    const end=start+gap.index,rest=text.slice(end+gap[0].length);
    if(rest.trim())return {first:text.slice(0,end),separator:gap[0],rest};
  }
  return {first:text,rest:""};
}
function moveIntro(){
  const intro=$("#intro"),bio=$("#bio");
  if(intro.value.trim()){
    bio.value=intro.value+(bio.value?(context.separator||"\n\n")+bio.value:"");
    intro.value="";
  }else{
    const {first,separator,rest}=firstParagraph(bio.value);
    intro.value=first;
    bio.value=rest;
    context.separator=separator;
  }
  intro.scrollTop=bio.scrollTop=0;
  updatePreview();
}
function previewPersona(item){
  const work=$("#auto").checked&&(val("work")||s.cast.find(c=>c.id===val("char"))?.work)||findChar(s).work;
  return {work,profile:resolvePersona(withBlocks(s,context.blocks),item,work)};
}
function updatePreview(){
  const item=personaFields(),inherit=item.mode==="inherit";
  $("#independent").hidden=inherit;
  $("#inheritance").hidden=!inherit;
  $("#bioLabel").textContent=inherit?"本文は共通設定のあとに追加します。空欄でも保存できます。":"";
  if(inherit){
    const move=label=>btn("moveIntro",label,"","chip");
    const action=$("#introAction");
    if(item.intro)action.innerHTML=move("冒頭を本文に戻す");
    else if(!item.body.trim())action.innerHTML="";
    else if(firstParagraph(item.body).rest)action.innerHTML=move("本文の最初の段落を冒頭へ");
    else action.innerHTML=move("本文をすべて冒頭へ")+hint("一部だけ移すには、本文の移したい部分のあとに空行を入れてください。");
    showOverrides(item.overrides);
  }
  const {work,profile}=previewPersona(item);
  if(inherit&&context.comparison)$("#compareNotice").textContent=(profile.common===context.original&&!profile.work?"元の本文と一致しています。":"元の本文から変更があります。")+
    "変更・除外を確認して保存してください。"+(!context.plan&&context.blocks.length!==commonBlocks(s).length?" 保存時に共通設定も改行で分けます。":"");
  $("#previewInfo").textContent=profileMode(item)+(item.includeWork?" ／ "+work+" で確認":"");
  $("#previewText").textContent=previewText(profile);
}
function switchProfileMode(){
  const mode=val("profileMode"),bio=$("#bio");
  if(mode===context.mode)return;
  if(mode==="standalone"){
    const item=personaFields("inherit");
    const {profile}=previewPersona(item);
    if(!confirm("適用後の全文を独立した本文にしますか？ 保存後は共通の変更が反映されません。")){
      $("#profileMode").value=context.mode;return;
    }
    context.append=bio.value;
    bio.value=[profile.common,profile.work].filter(Boolean).join("\n\n");
    context.flattened=bio.value;
    // Keep the draft split for a round trip. Saving independent text never commits it.
  }else if(bio.value===context.flattened){
    bio.value=context.append;
  }else{
    if(bio.value.trim()&&!confirm("今の本文を共通設定の末尾に追加します。コピー済みの部分がある場合は、キャンセルして「共通と比較して引き継ぐ」をお使いください。")){
      $("#profileMode").value=context.mode;return;
    }
    $("#intro").value="";
    if(context.comparison||context.plan){
      context.blocks=commonBlocks(s);context.comparison=false;delete context.plan;
      $("#compareNotice").textContent="";
      bindOverrides({});
    }
  }
  context.mode=mode;
  updatePreview();
}
function compareCommon(){
  const original=$("#bio").value,proposal=comparePersona(s,original)||compareCopiedLines(s,original);
  if(!proposal)throw Error("一致する箇所を特定できません。共通の項目を分けるか、手動で変更してください");
  context.plan=proposal.personas?proposal:null;
  context.original=original;
  context.comparison=true;
  context.blocks=proposal.blocks;
  context.mode=$("#profileMode").value="inherit";
  $("#intro").value="";
  $("#bio").value=proposal.body;
  $("#includeWork").checked=false;
  bindOverrides(proposal.overrides);
  $("#editChanges").open=true;
  $("#profilePreview").open=true;
  updatePreview();
}
function preference(x,status){
  const k=context.k,map={...s.prefs[k],[x]:status};
  if(s.prefs[k]?.[x]===status)delete map[x];
  s.prefs[k]=map;commit();pickList();
}
const cardFields=["基本情報","一人称・二人称・呼称","原作で確認できる特徴","口調・語彙","価値観・判断基準","対人関係・距離感","長所・欠点・弱み","趣味・習慣・生活感","個人的なキャラクター解釈","避けてほしい解釈"];
Object.assign(actions,{
  changeBlock,compareCommon,moveIntro,splitPersona,personas,editPersona:v=>editPersona(v),clonePersona:v=>{if(canDismiss())editPersona(v,true)},
  copyCommon:()=>{
    const bio=$("#bio"),common=profileText(commonBlocks(s));
    if(bio.value===common)return;
    if(bio.value.trim()&&!confirm("入力中の夢主設定を共通の内容で置き換えますか？"))return;
    bio.value=common;updatePreview();
    bio.scrollTop=0;
  },
  useDefault:v=>{s.defaultPersona=v;commit();personas()},
  removePersona:v=>{
    const linked=s.presets.filter(p=>p.persona===v);
    if(!confirm("このプロフィールを削除しますか？"+(linked.length?" 執筆プリセットの夢主も自動に戻ります。":"")))return;
    for(const p of linked)p.persona="";
    s.personas=s.personas.filter(x=>x.id!==v);
    if(s.defaultPersona===v)s.defaultPersona="";
    commit();personas();
  },
  savePersona:async v=>{
    const item={id:v||id(),name:val("nickname"),...personaFields(),...readScope()};
    if(!item.name||item.mode==="standalone"&&!item.body.trim())throw Error(item.mode==="inherit"?"プロフィール名を入力してください":"名前と設定を入力してください");
    if(Object.values(item.overrides||{}).some(x=>x.action==="replace"&&!x.body.trim()))
      throw Error("変更後の本文を入力するか「使用しない」を選んでください");
    const inherit=item.mode==="inherit",plan=inherit&&context.plan;
    const staged=plan?.personas||s.personas;
    const changed=inherit&&context.comparison&&(previewPersona(item).profile.common!==context.original||item.includeWork);
    if(plan||changed){
      const affected=staged.filter((p,i)=>p!==s.personas[i]).map(p=>p.name);
      const note=(changed?"比較時から本文が変わりました。":"")+
        (context.blocks.length!==commonBlocks(s).length?"共通設定も分割します。":"")+
        (affected.length?"「"+affected.join("」「")+"」の変更・除外も、出力を保ったまま分けます。":"");
      if(!confirm(note+"現在の引き継ぎ・変更・除外で保存しますか？"))return;
    }
    const next=v?staged.map(p=>{
      if(p.id!==v)return p;
      const {intro,overrides,includeWork,...rest}=p;
      return {...rest,...item};
    }):[...staged,item];
    const data=inherit&&(context.comparison||plan)?withBlocks(s,context.blocks):{...s};
    if(plan){
      for(const [i,p] of s.personas.entries()){
        if(p.id!==v&&resolvePersona(s,p,"").common!==resolvePersona(data,next[i],"").common)
          throw Error(p.name+" の本文を保てないため保存できません");
      }
    }
    data.personas=next;
    // Older clients must reject a profile they would silently render without its intro.
    if(data.heroBlocks?.some(b=>b.inline))data.profileRevision=4;
    else if(item.intro&&data.profileRevision<3)data.profileRevision=3;
    await saveProfiles(data);
    personas();
  },
  prefer:x=>preference(x,"fav"),rest:x=>preference(x,"rest"),
  insertCard:()=>{
    const el=$("#memo");
    for(const title of cardFields)if(!el.value.includes("【"+title+"】"))el.value+=(el.value?"\n\n":"")+"【"+title+"】\n";
    el.focus();
  }
});

function profile(standard=false,selected=findChar(s).work){
  if(standard)return standardProfile(selected);
  const p=profiles(s);
  modal("今回の夢主設定",hint("適用後の全文を今回だけ固定します。キャラが変わると標準に戻ります。")+
    select("once","今回のプロフィール",[["","適用中　"+profileLabel()],["base","共通・作品別"],...s.personas.map(p=>[p.id,p.name])])+
    area("common","夢主設定",p.common,6)+area("personal",selected,p.work,4),
    btn("profileReset","標準に戻す")+main("profileSave","保存する"));
  watchEdits("common","personal");
  $("#once").onchange=()=>{
    if(!canDismiss()){$("#once").value=context.once||"";return}
    const v=val("once"),saved=s.personas.find(x=>x.id===v);
    context.once=v;
    const resolved=v?resolvePersona(s,saved,selected):p;
    $("#common").value=resolved.common;
    $("#personal").value=resolved.work;
    watchEdits("common","personal");
  };
}
function extra(){
  modal("今回だけの追加指定",area("sub","補助シチュ",s.draft.sub,2,"帰り道、雨が上がったあとにもう一場面。")+
    area("free","AIへのリクエスト",s.draft.free,6,"例　キャラ視点で。最後まで告白はしないでほしい。")+
    hint("引き直しても残ります。不要になったらクリアしてください。"),
    btn("clearExtra","クリア")+main("extraSave","反映する"));
  watchEdits("free","sub");
}
function notes(char=s.draft.character,parent=null){
  const c=s.cast.find(c=>c.id===char);
  const items=s.notes.filter(n=>n.char===char||!n.char&&(!n.work||n.work===c?.work));
  modal(nameOf(c)+"のカルテ",hint("使用中のメモは、指定した世界観や舞台に合うときだけプロンプトに入ります。")+
  (items.map(n=>'<div class="listrow"><button class="grow" data-act="editNote" data-id="'+esc(n.id)+'">'+esc(n.title)+'<small>'+esc((n.char?"":"共通補足・")+(s.stages.find(t=>t.id===n.stage)?.title||SEED.worlds[n.world]?.label||"全世界観"))+'</small><div class="clip">'+esc(n.body)+'</div></button>'+btn("noteToggle",n.enabled?"使用中":"オフ","","chip"+(n.enabled?" on":""),n.id)+'</div>').join("")||'<div class="box" style="margin-top:16px">このキャラのメモはまだありません。<br>'+hint("一人称や呼び方、好きな台詞、恋心を隠すときの癖など、覚えてほしい解釈を書き留めておけます。")+'</div>'),
    main("editNote","メモを追加","plus"),parent);
  context.char=char;context.parent=parent;
}
function editNote(v){
  const {char,parent}=context,n=s.notes.find(n=>n.id===v)||{char,enabled:true};
  modal("カルテのメモ",input("title","見出し",n.title,"例　自分の解釈・好意の示し方")+area("memo","内容",n.body,6)+
    btn("insertCard","記入例の見出しを追加","plus","chip")+
    select("scope","適用範囲",[["","すべての世界観"],...worldOptions(),...stageOptions().slice(1)],n.stage||n.world||"")+
    check("enabled","条件が合うときに使う",n.enabled),
    (v?btn("deleteNote","削除","trash","danger",v):"")+main("saveNote","保存する","check",v),()=>notes(char,parent));
  context.n=n;watchEdits("title","memo","scope","enabled");
}
function currentPrompt(){
  const base=compose(s);return edited?.base===base?edited.value:base;
}
function promptView(){
  const base=compose(s),value=currentPrompt();
  modal("プロンプトを確認",'<div class="line spread"><div class="grow">'+select("model","出力先AI",Object.entries(targets),s.model)+'</div><div class="grow">'+check("wrap","コードブロック",s.wrap)+'</div></div>'+
    '<p class="hint" style="margin:12px 0">'+esc([nameOf(findChar(s)),profileLabel(),recipe(s).age,s.presets.length||s.draft.recipe?presetLabel():"",stageOf(s)?.title||SEED.worlds[s.world].label,"カルテ・補足 "+notesFor(s).length+"件"].filter(Boolean).join("　/　"))+'</p>'+
    (conflict()?'<p class="warning">'+esc(conflict())+'</p>':"")+
    '<details><summary>適用中の夢主を見る</summary>'+hint("設定から生成した内容です。完成文の手編集は含みません。")+
      '<div class="profileText">'+esc(previewText(profiles(s)))+'</div></details>'+
    area("result","完成文（直接編集できます）",value,12)+'<div class="flex spread"><small id="length"></small>'+btn("toCondition","今回の条件を見る","down","chip")+btn("rebuild","再生成","roll","chip")+'</div>'+hint("手編集はこの条件の間だけ有効です。残したい文は本棚に保存してください。"),
    btn("save","保存","bookmark")+main("copy","コピー","copy"));
  const count=()=>$("#length").textContent=$("#result").value.length.toLocaleString()+"文字";
  $("#result").oninput=()=>{edited={base,value:$("#result").value};count()};count();
  $("#model").onchange=$("#wrap").onchange=()=>{
    if($("#result").value!==base&&!confirm("手編集した文を置き換えて再生成しますか？")){$("#model").value=s.model;$("#wrap").checked=s.wrap;return}
    s.model=val("model");s.wrap=$("#wrap").checked;edited=null;commit();promptView();
  };
}
let copyReset;
const copyLabel=$('.bottom [data-act="copy"]').innerHTML;
function resetCopy(){
  clearTimeout(copyReset);
  const b=$('.bottom [data-act="copy"]');
  b.innerHTML=copyLabel;
  b.classList.remove("copied");
}
async function clipboard(t){
  if(!t.trim())throw Error("コピーする文章がありません");
  try{await navigator.clipboard.writeText(t)}
  catch{
    const el=document.createElement("textarea");
    el.className="copy-buffer";el.readOnly=true;el.value=t;
    (dlg.open?body:document.body).append(el);
    let ok=false;
    try{
      el.focus({preventScroll:true});el.select();el.setSelectionRange(0,t.length);
      ok=document.execCommand("copy");
    }catch{/* Offer manual copy below. */}finally{el.remove()}
    if(!ok){modal("手動でコピー",area("manual","全文を選択してコピーしてください",t,12));$("#manual").select();return}
  }
  if(!dlg.open){
    const button=$('.bottom [data-act="copy"]');
    clearTimeout(copyReset);
    button.innerHTML=icon("check")+"完了";
    button.classList.add("copied");
    copyReset=setTimeout(resetCopy,1300);
  }else message("コピーしました");
}
Object.assign(actions,{
  profile:()=>profile(),standard:()=>profile(true),
  profileReset:()=>{delete s.draft.personal;finish("標準の夢主に戻しました")},
  profileSave:async()=>{
    if(context.blocks){
      const blocks=readBlocks();
      const data=withBlocks(s,blocks);
      data.byWork={...context.byWork,[context.selected]:$("#personal").value};
      await saveProfiles(data);
      back();message("標準設定を更新しました");
    }
    else{
      const personal={common:val("common"),work:val("personal"),label:s.personas.find(x=>x.id===val("once"))?.name||"個別設定"};
      await saveProfiles({...s,draft:{...s.draft,personal}});
      close();message("今回の夢主設定を反映しました");
    }
  },
  extra,extraSave:()=>{s.draft.sub=val("sub");s.draft.free=val("free");finish()},
  clearExtra:()=>{$("#sub").value="";$("#free").value=""},
  notes:()=>notes(),charNotes:v=>{if(!canDismiss())return;const prev=context.prev;notes(v,()=>characters(true,prev))},
  noteToggle:v=>{const n=s.notes.find(n=>n.id===v);n.enabled=!n.enabled;commit();notes(context.char,context.parent)},
  editNote,saveNote:v=>{
    const memo=val("memo").split(/\n(?=【)/).filter(part=>!cardFields.some(t=>part.trim()==="【"+t+"】")).join("\n").trim();
    if(!memo)throw Error("内容を入力してください");
    const scope=val("scope"),n=context.n;
    Object.assign(n,{id:v||id(),title:val("title")||"メモ",body:memo,enabled:$("#enabled").checked,world:Object.hasOwn(SEED.worlds,scope)?scope:"",stage:s.stages.some(t=>t.id===scope)?scope:""});
    if(!v)s.notes.push(n);commit();back();
  },
  deleteNote:v=>{if(confirm("このメモを削除しますか？")){s.notes=s.notes.filter(n=>n.id!==v);commit();back()}},
  prompt:promptView,copy:()=>clipboard(currentPrompt()),
  rebuild:()=>{if(currentPrompt()===compose(s)||confirm("手編集を破棄して再生成しますか？")){edited=null;promptView()}},
  toCondition:()=>{const el=$("#result"),idx=el.value.indexOf("【キャラ】");el.focus();el.setSelectionRange(Math.max(0,idx),Math.max(0,idx));const old=el.value;el.value=old.slice(0,Math.max(0,idx));const top=el.scrollHeight-el.clientHeight;el.value=old;el.scrollTop=idx<0?0:top+el.clientHeight-65;el.setSelectionRange(Math.max(0,idx),Math.max(0,idx))}
});
function saveBook(v=""){
  $("#feedback").textContent="";
  const b=s.books.find(x=>x.id===v),oldName=b?.name||nameOf(findChar(s))+" × "+(s.draft.situation||s.draft.relationship||"夢小説");
  modal(b?"本棚の記録を編集":"本棚に保存",hint(b?"保存時のプロンプトと条件はそのまま残ります。":"条件と完成プロンプトを一緒に保存します。小説の本文はあとから追加できます。")+
    input("title","タイトル",oldName)+area("novel","小説の本文（任意）",b?.body,7,"AIの出力をここに貼り付け")+btn("split","本文の1行目をタイトルにする","","chip")+
    area("memo","メモ",b?.memo,2,"生成モデル、好きな場面など")+check("liked","お気に入り",b?.favorite),
    main("saveBook","保存する","bookmark",v),b?()=>read(v):null);
  watchEdits("title","novel","memo","liked");
}
function shelf(){
  modal("本棚",input("query","","","タイトル・キャラ・本文・メモで検索","search")+
    '<div class="flex" id="tabs"></div><div id="list" class="stack"></div>',main("save","今の条件を保存","bookmark"));
  context.tab="all";$("#query").oninput=libraryList;libraryList();
}
function libraryList(){
  const tab=context.tab;
  $("#tabs").innerHTML=Object.entries({all:"すべて",idea:"条件",story:"小説",fav:"お気に入り"}).map(([k,v])=>chip("bookTab",v,k,tab===k)).join("");
  const list=s.books.filter(b=>(tab==="all"||tab==="idea"&&!b.body||tab==="story"&&b.body||tab==="fav"&&b.favorite)&&matches([b.name,b.snap.character?.name,b.snap.character?.work,b.body,b.memo,b.snap.draft.situation,reusableDraft(b.snap).situation].join(" "),val("query")));
  $("#list").innerHTML=list.map(b=>entry("read",b.name,[date(b.snap.time),b.body?b.body.length+"字":"条件",nameOf(b.snap.character)].join("　"),b.favorite?"star":b.body?"book":"bookmark",b.id)).join("")||hint(s.books.length?"該当する記録はありません。":"ガチャ結果を保存すると、ここに並びます。");
}
function read(v){
  const b=s.books.find(x=>x.id===v);
  const reusable=b.snap.draft.character&&canRestore(s,b.snap);
  modal(b.body?"小説":"保存した条件",'<h3>'+esc(b.name)+'</h3>'+hint(date(b.snap.time)+"　"+workOf(b.snap.character))+
    '<div class="flex">'+btn("save",b.body?"編集":"小説を追加","pen","chip",v)+btn("exportBook","書き出し","file","chip",v)+btn("deleteBook","削除","trash","chip danger",v)+'</div>'+
    (b.memo?'<div class="box">'+esc(b.memo)+'</div>':"")+(b.body?'<article class="reader">'+esc(b.body)+'</article>':"")+
    '<div class="box">'+esc(reusableDraft(b.snap).situation)+hint(summary(b.snap))+(reusable?"":hint("キャラの登録がないため、この条件は再利用できません。"))+'</div><details><summary>保存時のプロンプト</summary>'+area("saved","",b.prompt,10)+'</details>',
    (reusable?btn("useBook","条件を使う","roll","border",v):"")+
    (b.prompt.trim()?main("copyBook","プロンプトをコピー","copy",v):""),shelf);
  $("#saved").readOnly=true;
  $("#saved").closest("details").hidden=!b.prompt.trim();
}
function download(name,t,type="application/json"){
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([t],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
Object.assign(actions,{
  shelf,save:saveBook,read,bookTab:v=>{context.tab=v;libraryList()},
  split:()=>{const lines=val("novel").replace(/^```[^\n]*\n([\s\S]*?)\n```$/,"$1").split("\n");if(lines.length<2)throw Error("タイトルと本文を貼り付けてください");$("#title").value=lines.shift().replace(/^#+\s*/,"");$("#novel").value=lines.join("\n").trim()},
  saveBook:async(v,button)=>{
    const books=s.books.slice();
    const item={name:val("title")||"無題",body:val("novel"),memo:val("memo"),favorite:$("#liked").checked};
    if(v){const i=books.findIndex(b=>b.id===v);books[i]={...books[i],...item}}
    else{
      const snap=snapshot(s);snap.draft.personal=profiles(s);
      books.unshift({...item,id:id(),snap,prompt:currentPrompt()});
    }
    button.disabled=true;
    try{
      await persistReplacement({...s,books});
      s.books=books;
      if(v){read(v);message("更新しました")}
      else{
        close();
        showSaved();
        const mark=$('.options [data-act="save"]');
        if(!matchMedia("(prefers-reduced-motion: reduce)").matches){
          mark.animate([{transform:"scale(1)"},{transform:"scale(1.25)"},{transform:"scale(1)"}],{duration:300});
        }
        $("#feedback").textContent="本棚に保存しました";
      }
    }finally{button.disabled=false}
  },
  useBook:v=>{remember();restore(s,s.books.find(b=>b.id===v).snap);edited=null;finish("条件を復元しました。カルテと固定文は現在の設定を使います")},
  copyBook:v=>clipboard(s.books.find(b=>b.id===v).prompt),
  deleteBook:async v=>{
    if(!confirm("この記録を削除しますか？"))return;
    const books=s.books.filter(b=>b.id!==v);
    await persistReplacement({...s,books});
    s.books=books;shelf();
  },
  exportBook:v=>{const b=s.books.find(b=>b.id===v);download("yume-"+v+".txt",[b.name,b.body,b.memo,b.prompt].filter(Boolean).join("\n\n"),"text/plain")}
});
function settings(){
  modal("設定",stack(entry("personas","夢主設定",profileLabel(),"user")+
    entry("presets","執筆プリセット",s.presets.length?presetLabel():"作品・部・キャラ別","pen")+
    entry("writing","文章とプロンプト",["共通",s.format.age,s.format.voice,s.format.size,s.format.pov].join(" ／ "),"pen")+
    entry("pools","ガチャ候補",fields.map(k=>labels[k]+" "+s.pools[k].length).join(" ／ "),"spark")+
    entry("stages","舞台設定",s.stages.length+"種類の舞台を編集","globe")+
    entry("backup","データ管理","バックアップ・旧版からの読み込み","file"))+
    '<p class="hint" style="margin-top:18px">設定や小説はこのブラウザ内に保存します。端末の変更や閲覧データの消去前にバックアップしてください。</p>');
}
function writing(){
  modal("文章とプロンプト",select("model","出力先AI",Object.entries(targets),s.model)+check("wrap","小説をコードブロックで囲む",s.wrap)+
    formatForm(s.format)+
    area("style","文章の好み",s.style,4,"視点、長さ、好きな描写、避けたい表現など")+
    area("avoid","本文で避けてほしい要素",s.avoid,2)+
    area("base","固定プロンプト",s.base,10)+hint("第8章の {{ここにキャラクター…}} を残すと、そこに条件が入ります。目印がなければ末尾に追加します。")+
    '<div class="flex">'+btn("defaultBase","標準 Ver."+promptRevision+" に戻す","roll","chip")+btn("oldBase","Ver.0.2.2","","chip")+'</div>'+
    (s.templates.length?select("version","過去の固定文",[["","過去の文を読み込む"],...s.templates.map((t,i)=>[String(i),date(t.time)+"　"+t.base.slice(0,24)])]):""),
    main("saveWriting","保存する"),settings);
  bindFormat();
  watchEdits("avoid","style","base","model","wrap","age","voice","size","pov","voiceText","sizeText","povText");
  if($("#version"))$("#version").onchange=()=>{if(val("version"))$("#base").value=s.templates[+val("version")].base};
}
function pools(k="relationship"){
  modal("ガチャ候補",'<div class="flex">'+fields.map(x=>chip("poolTab",labels[x],x,k===x)).join("")+'</div>'+hint("1行に1候補。空行と重複は保存時に取り除きます。")+
    area("pool",labels[k],s.pools[k].join("\n"),14),btn("poolReset","標準に戻す","roll")+main("savePool","保存する"),settings);
  context.k=k;watchEdits("pool");
}
function stages(v=""){
  modal("舞台設定",select("stage","舞台",[...stageOptions().slice(1),["","新しい舞台を追加"]],v||s.stages[0]?.id||"")+'<div id="stageForm"></div>',main("saveStage","保存する"),settings);
  const update=()=>{const t=s.stages.find(t=>t.id===val("stage"));$("#stageForm").innerHTML=input("title","名前",t?.title)+select("mode","世界観",worldOptions(),t?.worldMode||"modern")+area("stageText","AIに渡す設定",t?.body,9)};
  let current;
  const loadStage=()=>{current=val("stage");update();watchEdits("title","mode","stageText")};
  $("#stage").onchange=()=>{if(canDismiss())loadStage();else $("#stage").value=current};
  loadStage();
}
function backupName(){
  const now=new Date(),pad=n=>String(n).padStart(2,"0");
  const day=[now.getFullYear(),now.getMonth()+1,now.getDate()].map(pad).join("-");
  const time=[now.getHours(),now.getMinutes(),now.getSeconds()].map(pad).join("-");
  return "yume-gacha-"+day+"_"+time+".json";
}
function backup(){
  modal("データ管理",'<h3>バックアップ</h3>'+hint("キャラ・カルテ・条件・履歴・小説を含むデータを書き出します。ファイルの扱いにご注意ください。")+
    '<div class="flex">'+btn("export","全データを書き出す","file")+'</div><h3>データを読み込む</h3>'+
    hint("この版のバックアップ（v1〜v4）、または旧版の完全バックアップ v4 に対応。旧版ではキャラ・候補・夢主・固定文・本棚などを取り込みます。旧版の絞り込みや版履歴は引き継ぎません。カルテと補足はオフで取り込むため適用範囲をご確認ください。")+
    '<label class="btn" for="file">JSONファイルを選択</label><input hidden type="file" id="file" accept=".json,application/json"><div id="info"></div>',"",settings);
  let selection=0;
  $("#file").onchange=async e=>{
    const ticket=++selection;
    const file=e.target.files[0];if(!file)return;
    $("#actions").innerHTML="";
    try{
      const raw=await file.text();
      if(!dlg.open||e.target!==$("#file")||ticket!==selection)return;
      const data=JSON.parse(raw);
      const next=readBackup(data);
      context.next=next;
      context.next.openingRevision=2;
      $("#info").innerHTML='<p class="warning">現在のデータをキャラ'+next.cast.length+'人、本棚'+next.books.length+'件のデータで置き換えます。必要なら先に書き出してください。</p>';
      $("#actions").innerHTML=main("import","置き換えて読み込む");
    }catch{if(dlg.open&&e.target===$("#file")&&ticket===selection)$("#info").innerHTML=hint("ファイルを読み込めません。形式とバージョンを確認してください。")}
  };
}
Object.assign(actions,{
  settings,writing,oldBase:()=>{$("#base").value=SEED.base},defaultBase:()=>{$("#base").value=standardBase},
  saveWriting:async()=>{
    if(!val("base"))throw Error("固定文を入力してください");
    const f={};
    for(const k of Object.keys(formats)){
      f[k]=val(k);
      if(k!=="age")f[k+"Text"]=val(k+"Text");
    }
    if(!validFormat(f))throw Error("カスタムの内容を入力してください");
    const next={...s,avoid:val("avoid"),format:f,draft:{...s.draft},
      base:val("base"),style:val("style"),model:val("model"),wrap:$("#wrap").checked};
    delete next.draft.recipe;
    if(s.base.trim()!==next.base)next.templates=[{base:s.base,time:Date.now()},...s.templates].slice(0,10);
    await persistReplacement(next);
    Object.assign(s,next);
    render();back();message("保存しました");
  },
  pools:()=>pools(),poolTab:v=>{if($("#pool").value===s.pools[context.k].join("\n")||confirm("未保存の変更を破棄して切り替えますか？"))pools(v)},
  poolReset:()=>{$("#pool").value=stockPools()[context.k].join("\n")},
  savePool:()=>{const pool=unique(val("pool").split("\n").map(x=>x.trim()).filter(Boolean));
    if(!pool.length)throw Error("候補を1件以上入力してください");
    s.pools[context.k]=pool;s.filter.categories[context.k]="";commit();back();message("候補を保存しました")},
  stages,saveStage:()=>{
    const t={id:val("stage")||id(),title:val("title"),body:val("stageText"),worldMode:val("mode")};
    if(!t.title||!t.body)throw Error("名前と設定を入力してください");
    if(val("stage"))Object.assign(s.stages.find(x=>x.id===t.id),t);else s.stages.push(t);
    if(s.stage===t.id)s.world=t.worldMode;commit();back();message("舞台を保存しました")
  },
  backup,export:()=>download(backupName(),JSON.stringify({schema:"yume-gacha.starlit",version:s.profileRevision,data:s})),
  import:async()=>{const data=context.next;if(!confirm("現在のデータを置き換えますか？"))return;await persistReplacement(data);s=data;edited=null;close();render();message("読み込みました")}
});
function twist(skip=[]){
  const list=suggestions(s.draft,skip);
  const chosen=s.draft.twist;
  modal("物語にひとひねり",(chosen?'<div class="box gold">'+esc(chosen)+'</div>':hint(s.draft.situation||s.draft.relationship))+'<div class="stack" style="margin:16px 0">'+list.map((t,i)=>entry("useTwist",t,"",["moon","heart","spark"][i],t)).join("")+'</div>'+hint("ひとつ選ぶとプロンプトに加わります。条件に合わなくなると外れます。"),
    (chosen?btn("untwist","外す","close"):"")+btn("nextTwist","別の案を見る","roll"));
  context.list=list;
}
Object.assign(actions,{
  twist:()=>twist(),nextTwist:()=>twist(context.list),
  useTwist:t=>{remember();s.draft.twist=t;finish("ひとひねりを加えました")},
  untwist:()=>{remember();delete s.draft.twist;finish()}
});

// Keep the full series and unabridged conditions in the prompt and the editor.
function workCaption(c){
  const work=c?.work||"",series=c?.series?.length<=12?canonLabel(c.series):"";
  return '<small data-work="'+esc(work)+'" data-series="'+esc(series)+'">'+esc(series?workOf(c):work)+'</small>';
}
// A cached HTML page may still load app.js without the new typography helper.
function fitRows(){
  if(typeof fitConditions==="function")return fitConditions();
  for(const node of document.querySelectorAll(".condition")){
    const line=parseFloat(getComputedStyle(node).lineHeight);
    node.style.webkitLineClamp=Math.max(1,Math.floor((node.closest(".row").clientHeight-4)/line));
  }
}
const resizeRows=new ResizeObserver(fitRows);
resizeRows.observe($("#rows"));
document.fonts?.ready.then(fitRows);
init();
