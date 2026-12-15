"use strict";
// The displayed sentence is also the stored value. Only known phrases are
// decomposed. User prose and older book snapshots remain readable as-is.
const bondLabels={time:"知り合ってから",role:"立場",close:"親しさ",dating:"交際",love:"恋心の向き",aware:"自分の恋心の自覚",read:"相手の気持ちの認識",state:"今の状況"};
const bondKeys=Object.keys(bondLabels);
const oldMeeting="初対面 ＋ 主人公だけ恋心を自覚済み";
const meetingWithCrush=oldMeeting.replace("主人公","夢主");
// Older selections (including pinned parts) must parse before migration.
const roleParts=new Map([
  ["夢主は以前から相手に憧れていた","夢主は以前からキャラに憧れていた"],
  ["夢主だけが相手を知っていた","夢主だけがキャラを知っていた"],
  ["夢主だけが相手の好意に気づいている","夢主だけがキャラの好意に気づいている"]
]);
const bondPartLabel=x=>roleParts.get(x)??revisedLabel("relationship",x);
// Compound labels can predate the switch to 夢主. Only touch known bond parts.
function dreamBond(text,revision){
  if(!/主人公|相手/.test(text)||!bondParts(text))return text;
  const update=revision>=2?x=>roleParts.get(x)??x:bondPartLabel;
  return text.split(/(。| ＋ )/).map(update).join("");
}
const meetingCrush="初対面。夢主は以前からキャラに憧れていた";
const extraBonds=[
  "初対面。キャラは以前から夢主に憧れていた","初対面。夢主だけがキャラを知っていた",
  "初対面。キャラだけが夢主を知っていた","初対面。互いに噂だけは聞いていた",
  "手紙を交わしてきた二人が初めて会う","知り合って数か月","長年の友人",
  "まだ恋心はない","二人とも恋心に無自覚","二人とも自分の恋心に気づいている",
  "二人とも、自分だけが片想いをしていると思っている","夢主だけがキャラの好意に気づいている",
  "キャラだけが夢主の好意に気づいている","二人とも相手の好意に気づいていない",
  "夢主は脈がないと思っている","キャラは脈がないと思っている",
  "片方だけが相手を親友だと思っている","初対面。その日、夢主は恋に落ちる"
];
const bondGroups={
  time:["初対面","知り合ったばかりの二人","知り合って数か月","昔からの知り合い","幼なじみ","手紙を交わしてきた二人が初めて会う"],
  role:["恋愛でも仕事でもライバル","利害が一致して協力している二人","奇妙な因縁で結ばれた二人","命を預け合った戦友","互いに一目置いている好敵手","期限付きで一緒に暮らしている二人","共犯者めいた秘密の協力関係","同僚・仕事仲間","同期","先輩と後輩","上司と部下","同じチームの仲間","師弟（成人同士）","ルームメイト","同居人","隣人","常連客と店員","取引先同士","依頼人と担当者","同じ趣味の仲間","友達の友達","家族ぐるみの知り合い","守る側と守られる側","護衛する側とされる側","敵同士","相棒","宿命のライバル同士","同僚","契約で結ばれた主従（成人同士）","命の恩人と、その恩を返したい人"],
  close:["立場は違うが互いの能力を認めている二人","互いに頼りにしている","顔見知り","友人同士","親友","腐れ縁","犬猿の仲","長年の友人","よく会うのに名前しか知らない","顔見知り以上、友人未満","互いに一目置く","軽口を言い合える","軽口を言い合える対等な二人","互いの弱いところを知っている二人","人前ではそっけないが二人きりでは親しい","片方だけが相手を親友だと思っている"],
  dating:["恋人同士","友達以上恋人未満","付き合う直前","元恋人","復縁する直前","遠距離恋愛中の恋人","周囲には内緒の恋人","偽装恋人","婚約者","新婚","長年付き合っている恋人","恋人になったばかり"],
  love:["両想いだと周囲にはとっくにバレている二人","好きだと言えないまま何年も経った二人","両片想い","キャラ側の片想い","夢主側の片想い","まだ恋心はない","惹かれ合っている"],
  aware:["キャラだけ恋心を自覚済み","夢主だけ恋心を自覚済み","二人とも恋心に無自覚","二人とも自分の恋心に気づいている"],
  read:["好意に気づいているが関係を変えずにいる二人","二人とも、自分だけが片想いをしていると思っている","夢主だけがキャラの好意に気づいている","キャラだけが夢主の好意に気づいている","二人とも相手の好意に気づいていない","夢主は脈がないと思っている","キャラは脈がないと思っている"],
  state:["夢主だけがキャラの本当の顔を知っている","季節ごとに同じ場所で会う約束をしている二人","互いの初恋の相手だった二人","運命に引き離され、再び巡り合った二人","未練が残っている","喧嘩中","すれ違い中","仲直り直後","疎遠になっていた","秘密を共有","告白された直後","別れ話を切り出せずにいる","告白して返事を待っている","告白されて返事を保留している","一度振った・振られた後","秘密を共有している二人","かつて対立していた二人","年に一度だけ会う二人","夢主は以前からキャラに憧れていた","キャラは以前から夢主に憧れていた","夢主だけがキャラを知っていた","キャラだけが夢主を知っていた","互いに噂だけは聞いていた","その日、夢主は恋に落ちる"]
};
for(const [k,list] of Object.entries(encounterBonds))bondGroups[k].push(...list);
const bondIndex=new Map(bondKeys.flatMap(k=>bondGroups[k].map(x=>[x,k])));
const unpackBond=new Map([
  ["互いに頼りにしている相棒","相棒。互いに頼りにしている"],
  ["一度別れたが未練が残っている","元恋人。未練が残っている"],
  ["喧嘩中の恋人","恋人同士。喧嘩中"],["すれ違い中の恋人","恋人同士。すれ違い中"],
  ["別れ話を切り出せずにいる恋人","恋人同士。別れ話を切り出せずにいる"],
  ["恋愛感情を自覚する前の友人同士","友人同士。二人とも恋心に無自覚"],
  ["長年の友人から恋人になったばかり","長年の友人。恋人になったばかり"],
  ["敵同士なのに惹かれ合っている","敵同士。惹かれ合っている"]
]);
function bondParts(text){
  const result={};
  if(!text)return result;
  for(const part of (unpackBond.get(text)||text).split(/。| ＋ /)){
    const k=bondIndex.get(bondPartLabel(part));
    if(!k||result[k])return null;
    result[k]=part;
  }
  return result;
}
const bondText=p=>bondKeys.map(k=>p[k]).filter(Boolean).join("。");
const pinnedBond=d=>Object.fromEntries((d.bondPins||[]).map(k=>[k,bondParts(d.relationship)?.[k]]).filter(([,x])=>x));
const meetingState=x=>/憧れていた|だけが.*知っていた|噂だけ|その日、/.test(x);
function bondConflict(p){
  const {time,role,close,dating,love,aware,read,state}=p;
  const first=starts.test(time),penpal=time?.startsWith("手紙");
  if(love===friendship&&(dating||aware||read||/恋愛でも/.test(role)||/告白|返事|別れ話|未練/.test(state)))return true;
  if(/昔なじみ/.test(close)&&/ばかり|数か月/.test(time))return true;
  if(first){
    if(role&&!["隣人","依頼人と担当者","友達の友達","護衛する側とされる側","同僚","同僚・仕事仲間","同期"].includes(role))return true;
    if(!penpal)return !!(close||dating||love||aware||read||state&&!meetingState(state));
    if(state||dating||/顔見知り|名前しか|長年の友人|腐れ縁/.test(close)||/何年|周囲/.test(love))return true;
  }
  if(meetingState(state)&&time!=="初対面")return true;
  if(state==="未練が残っている"&&dating!=="元恋人")return true;
  if(/ばかり|数か月/.test(time)&&/昔から|幼なじみ|長年|腐れ縁|家族ぐるみ|運命|昔の|疎遠|年に一度|何年|復縁|再び巡り|戦友|初恋|別れ話|元恋人/.test(bondText(p)))return true;
  if(/幼なじみ/.test(time)&&/名前しか|顔見知り|友達の友達/.test(close+role))return true;
  if(/名前しか|顔見知り/.test(close)&&(dating||state||/相棒|同居|ルーム|主従|共犯|戦友|暮らし|家族ぐるみ/.test(role)))return true;
  if(dating&&/恋人同士|遠距離|内緒|婚約|新婚|長年|恋人になった/.test(dating)&&
    (love||aware||read||/返事|保留|振った|疎遠/.test(state)))return true;
  if(/遠距離/.test(dating)&&/同居|ルーム|一緒に暮らして/.test(role))return true;
  if(/別れ話/.test(state)&&!together.test(dating))return true;
  if(/何年|周囲にはとっくに/.test(love)&&(aware||read||dating||state))return true;
  if(/恋愛でも/.test(role)&&(dating||love||aware))return true;
  if(time==="昔からの知り合い"&&/名前しか/.test(close))return true;
  if(/敵同士/.test(role)&&/名前しか|親友/.test(close))return true;
  if(/無自覚/.test(aware)&&/脈がない/.test(read))return true;
  if(/キャラだけ恋心/.test(aware)&&/夢主は脈/.test(read)||/(?:主人公|夢主)だけ恋心/.test(aware)&&/キャラは脈/.test(read))return true;
  if(love==="まだ恋心はない"&&(aware||read||/付き合う|復縁|恋人未満/.test(dating)||/告白|返事/.test(state)))return true;
  if(/側の片想い/.test(love)&&(aware||read&&!(/(?:主人公|夢主)側の片想い/.test(love)?/キャラだけ|夢主は脈/:/夢主だけ|キャラは脈/).test(read)))return true;
  if(love==="両片想い"&&(aware||read))return true;
  if(/無自覚|だけ恋心/.test(aware)&&/互いに自分だけ|自分だけが片想い/.test(read))return true;
  if(/告白|返事|保留/.test(state)&&(read||aware||love))return true;
  return false;
}
// Keep manual choices available even when one label makes the other redundant.
function redundantBond(p){
  return p.role==="友達の友達"&&!!p.dating;
}
function bondOptions(s,list){
  const pins=pinnedBond(s.draft);
  const locked=Object.keys(pins);
  if(!locked.length)return list;
  const options=[];
  for(const x of list){
    const p=bondParts(x);
    if(!p||locked.some(k=>p[k]&&pins[k]!==p[k]))continue;
    const merged={...p,...pins};
    // Refill at most one unlocked slot, even for compound stock phrases.
    if(Object.keys(merged).length>locked.length+1)continue;
    if(redundantBond(merged)&&!redundantBond(pins))continue;
    if(!bondConflict(merged))options.push(bondText(merged));
  }
  if(!options.length&&!bondConflict(pins))options.push(bondText(pins));
  return unique(options);
}
function bondTimeline(text,previous){
  const p=bondParts(text);
  if(!p)return "";
  const notes=[];
  if(p.time==="初対面"){
    if(p.state?.startsWith("その日"))notes.push("出会う前には恋心はなく、その日の出来事で惹かれる過程を描く。");
    else if(p.state)notes.push("直接会うのは今回が初めて。以前から知っていた範囲と、その場で初めて知ることを区別する。");
    else notes.push("二人はこの場で初めて知り合う。出会う前からの恋心や共有の思い出を前提にしない。");
  }else if(p.time?.startsWith("手紙"))notes.push("交流は手紙だけで、今回が初めての対面。");
  if(p.love===friendship){
    const note="二人の友情を描く。親密さや献身を恋心の伏線にせず、結末まで友人として扱う。";
    return previous?note:notes.join("")+note;
  }
  if(previous){
    if(p.aware||p.read||p.love)notes.push("物語の冒頭で、誰が誰に惹かれ、自分の恋心にどこまで気づき、相手の気持ちをどう捉えているかを区別する。描写は視点人物が知り得る範囲にとどめる。");
    if(p.aware?.includes("だけ"))notes.push("自覚していない側にも、まだ恋と気づかない好意がある。");
    return notes.join("");
  }
  // These describe the starting point, not an opening scene or a required ending.
  if(p.love==="まだ恋心はない")notes.push("物語の始まりには、どちらにも恋心はない。その後の気持ちは、二人が実際に経験することから描く。");
  else if(p.love==="両片想い")notes.push("互いに惹かれているが、どちらも相手の気持ちを確かめられずにいる。");
  else if(p.love?.endsWith("側の片想い"))notes.push("物語が始まる時点で恋をしているのは、指定された側だけ。");
  if(p.aware?.includes("だけ"))notes.push("自覚していない側にも、まだ恋と気づかない好意がある。");
  else if(p.aware==="二人とも恋心に無自覚")notes.push("互いに惹かれているが、二人ともまだその気持ちを恋と捉えていない。");
  else if(p.aware&&!p.read)notes.push("二人とも自分の恋心は自覚している。相手の気持ちをどこまで察しているかは、それぞれが見聞きしたことをもとに描く。");
  if(p.read)notes.push("自分の気持ちと、相手の気持ちについての認識を分け、その人が知り得る範囲で言動に反映する。");
  return notes.join("");
}
function upgradeBonds(s){
  if(s.bondRevision)return;
  const pool=s.pools.relationship,stock=[...SEED.pools.relationship,...newRelations];
  if(pool.includes(oldMeeting)){
    const untouched=JSON.stringify(pool)===JSON.stringify(stock);
    s.pools.relationship=untouched?stockPools().relationship:unique(pool.map(x=>x===oldMeeting?meetingCrush:x));
    const prefs=s.prefs.relationship;
    if(prefs?.[oldMeeting]){prefs[meetingCrush]??=prefs[oldMeeting];delete prefs[oldMeeting]}
  }
  if(s.draft.relationship===oldMeeting)s.draft.relationship=s.locks.relationship?meetingWithCrush:meetingCrush;
  s.bondRevision=1;
}
function bondPool(s){
  const pool=candidates(s,"relationship",defaultFilter());
  return new Set(pool.flatMap(x=>Object.values(bondParts(x)||{})));
}
function bondChoices(s,p,k,allowed=bondPool(s)){
  return bondGroups[k].filter(x=>{
    if(!allowed.has(x)||x===p[k]||s.prefs.relationship?.[x]==="rest")return false;
    const next={...p,[k]:x};
    if((k==="role"||k==="dating")&&redundantBond(next))return false;
    return !bondConflict(next)&&!clashes({...s.draft,relationship:bondText(next)});
  });
}
