"use strict";
const modern=new RegExp(SEED.modern+"|スマホ|スマートフォン|オンライン|SNS|アプリ|自販機|既読|チャット|終バス|配信|着信|ゲーム機|パソコン|イヤフォン|ソファで映画");
const school=new RegExp(SEED.school);
// Preserve the shipped texts for exact matching and rollback.
const standardBase023=SEED.base.replace("Ver.0.2.2","Ver.0.2.3")
  .replace(/特に指定がない場合は、少し文学的[\s\S]*?(?=感情を端的)/,
    "指定のない部分は作品に合う自然な散文で書いてください。視点・分量・文体は今回の指定に従い、文章の好みや今回だけの自由記述をプリセットより優先してください。指定された到達点を越えないでください。\n\n")
  .replace(/感情を端的な言葉にまとめることを急がず、[^。]+。\n\n/,"");
const standardBase024=standardBase023.replace("Ver.0.2.3","Ver.0.2.4")
  .replace("夢主の年齢・呼称・口調・性格・身長は後続の指定に従ってください。",
    "夢主設定は、その人物がどのように暮らし、考え、振る舞うかを支える人物資料です。本文で触れない事柄も含め、設定との整合性を保ってください。")
  .replace("夢主にも、その場で",
    "設定の各項目を本文で紹介する必要はありません。今回の場面で自然に表れるものだけを取り上げ、言及する機会のない特徴は最後まで描写しなくて構いません。ただし、今回の条件で明示的に描写を求められた要素は優先してください。\n\n夢主にも、その場で")
  .replace("身長や体格の情報は、",
    "容姿、声、香り、性格、習慣などを描く際は、設定文の語句や形容をそのまま並べず、視点人物がその瞬間に何に注意を向け、どう受け取るかに応じて、描く特徴と表現を選んでください。\n\n"+
    "同じ特徴でも、光や距離、動作、時間の経過、二人の親しさや心理によって、気づくことや受ける印象は変わります。場面に馴染む平易な言葉、言い換え、比喩、仕草や反応による間接的な表現を、語り口に応じて使い分けてください。\n\n"+
    "一度にいくつもの特徴を詰め込んだり、言い換えや比喩を使うこと自体を目的にしたりしないでください。\n\n身長や体格の情報は、")
  .replace("- 各条件が一つの出来事","- 今回描くよう指定された条件が一つの出来事")
  .replace("- 夢主やキャラクターの台詞が自然か。",
    "- 夢主やキャラクターの台詞が自然か。\n- 人物設定を紹介するためだけの描写や台詞が紛れ込んでいないか。その特徴に今、視点人物が注目する理由や、話者が口にする理由があるか。");
const standardBase025=standardBase024.replace("Ver.0.2.4","Ver.0.2.5")
  .replace(/今回の状況で何に最初に[\s\S]*?(?=### 世界観と創作の範囲)/,
    "原作でその人物が実際にした選択を手がかりに、今回の場面で真っ先に何を気にし、何を望み、何を当然と思っているかを考えてください。相手の反応から何を読み取り、何を見落とすかによっても、次の一言や行動は変わります。\n\n"+
    "好意の強さと、相手の気持ちを察する力、自分を抑える力、本心を言葉にする巧みさは別々です。恋愛を円満に進めるために急に物分かりをよくしたり、逆に個性を強調するために本来の思いやりを削ったり、欠点を誇張したりしないでください。\n\n"+
    "関係が動く場面でも、その人自身の関心や譲れないものを大切にしてください。普段と違う選択をするなら、何がその人を動かしたのかが、そこまでの出来事から伝わるようにしてください。\n\n")
  .replace(/執筆前に、今回もっとも[\s\S]*?(?=雰囲気の指定は)/,
    "今回の関係性とシチュエーションから、中心に据える感情や変化を一つ定め、各条件をその流れに織り込んでください。相手に惹かれる理由や、相手との距離が変わるきっかけには、その人の経験や関心、考え方を反映してください。\n\n"+
    "指定された行動ややり取りが見せ場なら、誰が何をし、相手がどう応じたかを場面として描いてください。独自のテーマや小道具のために、肝心の出来事を結果の報告だけで済ませないでください。\n\n"+
    "指定の出来事に第三者が関わる場合は、その人自身の事情や思惑を踏まえ、その言動が二人の受け止め方や次の行動にどう響くかを描いてください。\n\n")
  .replace(/夢主にも、その場で[\s\S]*?(?=### 夢主の口調)/,
    "夢主自身がその場で何を知り、何に興味を持ち、何を望むかを考え、自分で選び行動する余地を持たせてください。迷いや勘違い、失敗も、性格や相手との距離感に沿って描いてください。\n\n"+
    "意外性や可愛らしさを狙って、夢主の人柄にそぐわない癖や仕草を足さないでください。話を進めるためだけの不自然な反論や挑発、極端な鈍感さ、過剰な積極性も避けてください。\n\n")
  .replace("時間を大切にしてください。\n\nそのあいだに",
    "時間を大切にしてください。考えるより先に動く人なら、行動した後で自分の気持ちに気づくこともあります。\n\nそのあいだに")
  .replace(/恋愛感情がどんな小さな[\s\S]*?(?=身体接触では)/,
    "恋愛を描くときは、好意がその人のどんな小さな欲求や選択に表れるかを丁寧に描いてください。触れるかどうかを決める一瞬や、いつもの距離、視線、声、沈黙が違って感じられる瞬間も大切にしてください。\n\n"+
    "具体的な接触の有無や到達点の指定を守り、互いの意思と示された境界を尊重してください。気遣いや自制を描く場合は、その人が何を気にして、どう振る舞うかを二人の関係とその場の状況から考えてください。\n\n")
  .replace("台詞には、その人物がその場で実際に口にしたくなる理由を持たせてください。",
    "台詞には、その人物がその場で実際に口にしたくなる理由を持たせてください。本人が望むこと、口にする理由、相手に伝わることは、一致するとは限りません。")
  .replace("移動や準備などの経過は必要に応じて圧縮し、文章の速度に緩急をつけてください。",
    "移動や準備は必要に応じて短くまとめて構いません。場面が変わっても、誰がどこで誰と話しているか、途中だった行動がどうなったかを読者が自然に追えるようにしてください。")
  .replaceAll("恋愛の山場","物語の山場")
  .replace("- その人物だからこそ成立する物語になっているか。\n- 今回描くよう指定された条件が一つの出来事と感情の流れに自然に統合されているか。",
    "- 口癖や固有名詞を外しても、肝心な場面での選択とその理由に、その人物らしさが残るか。\n- 指定された出来事の見せ場を描いたか。そこでのやり取りが次の行動や心の動きにつながっているか。");
const standardBase026=standardBase025.replace("Ver.0.2.5","Ver.0.2.6")
  .replace(/この固定プロンプトに続く条件.*?執筆してください。/,
    "第8章の条件をすべて読み、次の方針に沿って短編夢小説を執筆してください。")
  .replace(/キャラクターを固有の思想[\s\S]*?(?=## 2\.)/,
    "キャラクターを、固有の考え方や感性、欠点、日々の暮らしを持つ一人の人間として描いてください。夢主と関わる中で、その人の心や行動に生まれる変化を描いてください。別の人物なら展開も変わる、この二人ならではの短編を目指してください。\n\n")
  .replace(/指示同士が衝突した場合は、.*?ください。/,
    "「越えない一線」と以下の描写の上限を守り、第8章の条件を一般的な執筆方針より優先してください。同じ項目に指定が重なる場合は「今回だけの追加指定」を優先し、文体については「文章の好み」や文体見本をプリセットより優先してください。")
  .replace("キャラカルテや補足資料がある場合は、それを最優先の正本として扱ってください。",
    "人物像の基準はキャラカルテや補足資料とし、そこに指定のない部分は原作に従ってください。")
  .replace(/恋愛を円満に進めるために[\s\S]*?(?=### 世界観と創作の範囲)/,
    "相手を気遣うときにも、本人の関心や都合、譲れないものがどう働くかを考え、本来の思いやりも欠点もその人らしい加減で描いてください。\n\n"+
    "普段と違う選択をするなら、相手のどんな言動や出来事がその人を動かしたのか、そこまでの流れから伝わるようにしてください。\n\n")
  .replace(/今回の関係性とシチュエーションから[\s\S]*?(?=指定の出来事に第三者)/,
    "今回の関係性を出発点に、二人の間で起きることと心の動きを一つの流れに織り込んでください。二人がそれぞれ何を望み、相手の反応を受けてどう動くかを手がかりに、指定のない展開や結末を自由に組み立ててください。\n\n"+
    "シチュエーションの中心となる行動ややり取りは、読者がその場に立ち会えるように描いてください。場所や状況だけが指定されている場合は、それが二人の選択にどう影響するかを描いてください。\n\n")
  .replace(/夢主自身がその場で[\s\S]*?(?=### 夢主の口調)/,
    "夢主にも、その場で知ったことや自分の興味、望みをもとに、自分で選んで行動する余地を持たせてください。冗談やふとした仕草、勘違いや失敗にも、夢主の人柄と相手との距離感を反映してください。\n\n")
  .replace("後続の口調指定を最優先します。","夢主の口調は第8章の指定に従ってください。")
  .replace(/人物が何かを感じ、[\s\S]*?(?=具体的な接触の有無)/,
    "すでに自覚している気持ちは出発点にし、今回の出来事で新たに心が動く瞬間を大切にしてください。考えるより先に言葉や行動が出ることも、あとになって気持ちに気づくこともあります。\n\n"+
    "何に目が留まり、何をためらい、どんな些細なことをしたくなったのか。その人の知覚や生活の細部を通して、読者が心の動きを辿れるように描いてください。\n\n"+
    "恋愛を描くときは、相手のどんなところに惹かれ、それがどんな小さな欲求や選択に表れるかを描いてください。何気ない一言やいつもの仕草も、この相手だからこそ特別な意味を持つことがあります。その一瞬を読者も味わえるようにしてください。\n\n")
  .replace(/後続の条件に「文章の好み」[\s\S]*?(?=### 具体描写)/,
    "文体やリズム、温度感は第8章の指定に合わせ、指定のない部分は作品に合う自然な散文で書いてください。\n\n")
  .replace("- 指定された出来事の見せ場を描いたか。そこでのやり取りが次の行動や心の動きにつながっているか。",
    "- シチュエーションの中心を場面として描いたか。どのやり取りに、この二人ならではの魅力が表れているか。");
const previousBases=new Map([[SEED.base.trim(),"0.2.2"],[standardBase023.trim(),"0.2.3"],
  [standardBase024.trim(),"0.2.4"],[standardBase025.trim(),"0.2.5"],[standardBase026.trim(),"0.2.6"]]);
const promptRevision="0.2.7";
const standardBase=standardBase026.replace("Ver.0.2.6","Ver."+promptRevision)
  .replace("- 口癖や固有名詞を外しても、肝心な場面での選択とその理由に、その人物らしさが残るか。",
    "- 口癖や固有名詞を外しても、二人の着眼点や選択の理由から、それぞれの人柄と今の関係が伝わるか。")
  .replace("- シチュエーションの中心を場面として描いたか。どのやり取りに、この二人ならではの魅力が表れているか。",
    "- シチュエーションの中心を場面として描き、そこに至るきっかけも読者が自然に辿れるか。");
const assists={generic:"",gemini:"要約に切り替えず、結末まで完成稿を書いてください。",chatgpt:"確認の過程は出力せず、完成稿を提示してください。",claude:"指定の出力形式を守り、解説を添えずに仕上げてください。",muse:"挨拶を省き、指定された語り口で完成稿を返してください。"};
// A restored standard template should reproduce the wording of its chapter 8.
const previousVoices={"文学的":"やや古風で品のある語彙、情緒と余韻のある密度の高い散文。繊細な知覚と生活の細部を拾い、感情を自覚するまでの連想や遠回り、身体や仕草に現れるまでの時間を描く。読者自身が感情を発見できる余白を残す。","文学的（現代語）":"地の文は今の生活に馴染む現代語で、具体的な知覚と連想を重ねた密度のある散文に。感情を自覚するまでの遠回りと余韻を残す。古めかしい言い回しは避け、台詞は原作や夢主の口調に従う。"};
const formats={
  age:["年齢",{"原作年齢":"原作での年齢を尊重し、未成年には官能的な描写を用いず心情と関係性の変化のみを描く。","全員成人AU":"全員が18歳以上の成人であるAU。原作で未成年の人物も成人後の姿で描く。原作の年齢に依存する設定は整合させ、描写上限は守る。"}],
  voice:["文体",{"おまかせ":"場面と人物から語りの温度とリズムを選ぶ。","スタンダード":"読みやすい自然な現代語で会話、動作、内面をバランスよく描く。","文学的":"やや古風で品のある語彙を使い、繊細な知覚と生活の細部を重ねた密度の高い散文に。ときには情景や連想をたどって遠回りし、読者自身が感情を発見できる余白を残す。","文学的（現代語）":"地の文は今の生活に馴染む現代語で、具体的な知覚と連想を重ねた密度のある散文に。心の動きや言葉と仕草の機微を丁寧に描き、余韻を残す。古めかしい言い回しは避け、台詞は原作や夢主の口調に従う。","ライトノベル風":"視点人物の個性的な内語とテンポのよい掛け合いで場面を動かす。","心理描写重視":"相反する欲求や言い訳が選択に至るまでを内側から辿る。","映画的":"光と音、位置関係、表情の変化や場面の切り替えで心情を映す。","会話中心":"言い淀みや話題の逸れ方に距離感をにじませ、対話で展開を作る。","夢小説らしい甘さ":"自分だけに向けられた気遣いや呼び方を通して、ときめきと親密さを味わわせる。"}],
  size:["分量",{"おまかせ":"出来事の規模に合う短編の長さを選ぶ。","掌編":"約600〜1,200字","短め":"約1,500〜2,500字","標準":"約3,000〜5,000字","長め":"約6,000〜9,000字"}],
  pov:["視点",{"おまかせ":"物語に合う視点人物と人称を選び、一貫させる。","夢主視点・三人称":"夢主に限定した三人称","夢主視点・一人称":"夢主の一人称","キャラクター視点・三人称":"選択キャラに限定した三人称","キャラクター視点・一人称":"選択キャラ本人の一人称"}]
};
const defaults=()=>({age:"原作年齢",voice:"おまかせ",size:"おまかせ",pov:"夢主視点・三人称"});
// Same names in different works must never share a series rule.
const presetFields=["voice","size","pov"];
const scopeKeys=["work","series","char","world","stage"];
function scopeRank(p,scope){
  if(scopeKeys.some(k=>p[k]&&p[k]!==scope[k]))return 0;
  return (p.char?32:0)+(p.series?16:0)+(p.work?8:0)+(p.stage?2:0)+(p.world?1:0);
}
function scopeOf(s,d){
  const c=findChar(s,d);
  return {work:c?.work,series:c?.series,char:c?.id,world:s.world,stage:s.stage};
}
function matchingPresets(s,d=s.draft){
  const scope=scopeOf(s,d);
  const list=s.presets.filter(p=>p.auto&&scopeRank(p,scope))
    .sort((a,b)=>scopeRank(b,scope)-scopeRank(a,scope));
  const once=s.presets.find(p=>p.id===d.preset);
  return once?[once,...list.filter(p=>p!==once)]:list;
}
// Resolve independently so a character POV does not erase a series voice.
function recipe(s,d=s.draft){
  if(d.recipe)return d.recipe;
  const f={...s.format,style:s.style};
  const list=matchingPresets(s,d);
  for(const k of presetFields){
    const p=list.find(p=>p[k]);
    if(p){f[k]=p[k];f[k+"Text"]=p[k+"Text"]||""}
  }
  for(const k of ["style","direction","exclude"]){
    const p=list.find(p=>p[k]!=null);
    if(p)f[k]=p[k];
  }
  return f;
}
function validPreset(p){
  return p&&typeof p.id==="string"&&p.id.trim()&&typeof p.name==="string"&&p.name.trim()&&
    typeof p.auto==="boolean"&&(!p.auto||scopeKeys.some(k=>p[k]))&&(!p.series||p.work)&&
    [...scopeKeys,"persona","style","direction","exclude",...presetFields.flatMap(k=>[k,k+"Text"])].every(k=>p[k]===undefined||typeof p[k]==="string")&&
    presetFields.every(k=>!p[k]||Object.hasOwn(formats[k][1],p[k])||p[k]==="カスタム"&&p[k+"Text"]?.trim());
}
function resetCharacterSettings(d){
  delete d.personal;delete d.recipe;delete d.preset;
}

function validFormat(f){
  return f&&Object.entries(formats).every(([k,[,items]])=>
    (Object.hasOwn(items,f[k])||k!=="age"&&f[k]==="カスタム"&&f[k+"Text"]?.trim())&&
    typeof (f[k+"Text"]??"")==="string");
}
function addFormat(f,add,previous){
  for(const [k,[title,items]] of Object.entries(formats)){
    const custom=f[k]==="カスタム";
    const old=previous&&k==="voice"?previousVoices[f[k]]:null;
    add(title+"・"+f[k],custom?f[k+"Text"]:old??items[f[k]]);
  }
}

const openIdeas={
  "完全おまかせ":"追加の行動は指定しない。人物と状況から最も自然な展開を自由に選ぶ。",
  "原作のモチーフ":"原作ゆかりの物や場所を、二人の選択を変えるきっかけにする。",
  "日常生活の発見":"普段の暮らしの小さな工夫から、知らなかった一面を見つける。",
  "心理描写重視":"口にできずにいる小さな欲求の生まれ方を掘り下げる。",
  "意外性重視":"読み返すとその人物らしいと思える意外な選択を一つ置く。",
  "余韻重視":"出来事の後にも残る感覚や、次の日の小さな変化を印象に残す。",
  "会話の面白さ":"二人にしか通じない言葉の面白さで距離を表現する。",
  "物語の完成度":"冒頭のささやかな問いに、最後の選択が自然に応える構成にする。",
  "追加条件は特になし。キャラらしさを最優先する":"その人物の経験や信念からしか出てこない判断に焦点を当てる。"
};
const relationAxes=[
  ["自覚",/自覚|片想い|両想い/],["状態",/喧嘩|すれ違い|返事|直後|直前|疎遠/],
  ["交際",/恋人|婚約|新婚|復縁|付き合/],["親密度",/初対面|顔見知り|幼なじみ|友人|親友|知り合/],
  ["社会",/同僚|上司|同期|先輩|仲間|店員|師弟|主従|敵同士|護衛/]
];
const axis=x=>relationAxes.find(([,re])=>re.test(x))?.[0]||"特徴";
const starts=/初対面|初めて顔を合わせ|初めて出会|初めて会う/;
const together=/恋人同士|の恋人|遠距離恋人|付き合っている|婚約者|新婚|恋人になった/;
function timeline(rel,scene,previous){
  const note=bondTimeline(rel,previous);
  if(note&&rel!==oldMeeting&&rel!==meetingWithCrush)return note;
  const parts=rel.split(/\s*[＋+]\s*/);
  if(starts.test(rel+scene)&&/だけ.*自覚|片想い/.test(rel))
    return "初対面から始め、指定の恋心を自覚するまでを物語中の変化として描く。結末で両想いにする必要はない。";
  if(together.test(rel)&&/告白された直後|告白しよう/.test(rel+scene))
    return "冒頭から交際中。告白は改めて気持ちを伝える機会として扱う。";
  if(parts.length>1)return "物語が始まる時点の二人の関係として扱い、その後の変化は成り行きに委ねる。";
  return "";
}
const newRelations=["初対面","初対面 ＋ 主人公だけ恋心を自覚済み","恋人同士 ＋ 告白された直後","同僚 ＋ 軽口を言い合える","幼なじみ ＋ 疎遠になっていた","敵同士 ＋ 秘密を共有","顔見知り ＋ キャラ側の片想い","上司と部下 ＋ 互いに一目置く","相棒 ＋ 仲直り直後"];
function revisedLabel(k,x){
  const changes=wordingChanges[k];
  return Object.hasOwn(changes,x)?changes[x]:x;
}
function previousPools(){
  const p=copy(SEED.pools);
  p.extra=unique([...p.extra,...Object.keys(openIdeas)]);
  p.relationship.push(...newRelations.map(x=>x===oldMeeting?meetingCrush:x),...extraBonds);
  for(const k of Object.keys(wordingChanges))p[k]=p[k].map(x=>revisedLabel(k,x));
  return p;
}
function stockPools(){
  const p=previousPools();
  for(const k of Object.keys(additions))p[k].push(...additions[k]);
  return p;
}
function upgradeEncounters(s){
  if(s.encounterRevision)return;
  const prev=previousPools();
  for(const k of Object.keys(additions)){
    if(s.pools[k].length===prev[k].length&&prev[k].every((x,i)=>s.pools[k][i]===x))
      s.pools[k].push(...additions[k]);
  }
  s.encounterRevision=1;
}
// Reusable levels: pre-industrial, rail, analogue, mobile, networked.
// Unknown settings allow adaptation without inventing a canon date.
const periods={
  "ジョジョの奇妙な冒険":[1,1,2,2,3,4,1,4,4],
  "ヒカルの碁":3,"名探偵コナン":4,"DEATH NOTE":3,"幽☆遊☆白書":2,
  "ジョーカー・ゲーム":1,"鬼太郎誕生 ゲゲゲの謎":1,
  "忍たま乱太郎":0,"原神":0,"Dr.STONE":0,"刀剣乱舞ONLINE":0,"ファイアーエムブレム 風花雪月":0
};
const facilities=[
  [4,/スマホ|スマートフォン|オンライン|SNS|アプリ|既読|チャット|配信|ビデオ通話/],
  [3,/携帯|メッセージ|誤送信|着信|メール/],
  [2,/ゲームセンター|コンビニ|テレビ|エアコン|カラオケ|ゲーム機|パソコン|イヤホン|イヤフォン|冷蔵庫|スーパー|ヘッドホン/],
  [1,modern]
];
function fits(x,w,c){
  if(!x||w==="unrestricted"||w==="school")return true;
  if(w==="modern")return !school.test(x)||modern.test(x);
  const info=Object.hasOwn(periods,c?.work)?periods[c.work]:null;
  const level=Array.isArray(info)?info[parseInt(c.series)-1]:info;
  if(level==null)return true;
  if(school.test(x)&&level===0&&!/忍たま|風花雪月/.test(c.work))return false;
  return !facilities.some(([min,re])=>level<min&&re.test(x));
}
// The stage overrides the source work. An edited stage has no inferred era.
function stockSetting(s){
  if(!s.stage)return "";
  const t=stageOf(s);
  return t&&SEED.stages.some(x=>x.id===t.id&&x.body===t.body&&x.worldMode===s.world&&t.worldMode===s.world)
    ?t.id.slice("builtin-stage-".length):"custom";
}
function fitsScene(s,x,c,setting=stockSetting(s)){
  if(!fits(x,s.world,c))return false;
  if(setting==="taisho-romance")return !facilities.some(([min,re])=>min>1&&re.test(x));
  return true;
}
const japanWorks=new Set(["ヒカルの碁","名探偵コナン","幽☆遊☆白書","忍たま乱太郎","鬼太郎誕生 ゲゲゲの謎","ヒプノシスマイク -Division Rap Battle-"]);
const fantasyWorks=new Set(["原神","ファイアーエムブレム 風花雪月","ディズニー ツイステッドワンダーランド"]);
function region(s,c,setting){
  if(setting==="custom")return "";
  if(s.world==="modern"||setting==="taisho-romance"||setting==="ayakashi")return "jp";
  if(["royal-court","knight-adventure","magic-academy"].includes(setting))return "fantasy";
  if(s.world!=="canon")return "";
  if(c?.work==="ジョジョの奇妙な冒険")
    return ({"1部":"uk","4部":"jp","5部":"it","6部":"us","7部":"us","8部":"jp","9部":"hi"})[c.series]||"";
  return japanWorks.has(c?.work)?"jp":fantasyWorks.has(c?.work)?"fantasy":"";
}
function localTradition(x){
  const tag=encounterInfo.get(x)?.tag;
  if(tag==="jp"||tag==="it"||tag==="hi")return tag;
  return /節分|豆まき|初詣|七夕|浴衣|こたつ|除夜の鐘|十五夜|縁側|夏祭り/.test(x)?"jp":"";
}
function settingNote(s,c,d){
  if(s.world==="unrestricted"&&!s.stage)return "";
  const place=region(s,c,stockSetting(s));
  if(![d.situation,d.sub,d.extra].some(x=>localTradition(x)&&localTradition(x)!==place))return "";
  return "土地や時代に馴染まない風習は、現地の常識と決めつけない。人物の来歴や誘いなど、その場で行う自然な理由があれば生かす。無理があれば、二人の行動と感情のきっかけを保って土地に合う行事に読み替える。明示された舞台や個別指定を優先する。";
}
function sceneWeight(x,rel,setting,place){
  const tag=encounterInfo.get(x)?.tag,local=localTradition(x);
  let w=1;
  if(local&&place)w*=local===place ? 2 : (place==="hi"&&local==="jp" ? .35 : .12);
  if((setting==="seaside-summer"||place==="hi")&&/冬至|大雪|雪道|初雪|雪かき|雪解け|こたつ|冬の|白い息/.test(x))w*=.08;
  if(setting==="seaside-summer"&&tag==="summer")w*=2;
  if(["royal-court","knight-adventure","magic-academy","ayakashi"].includes(setting)&&modern.test(x))w*=.1;
  if(tag==="couple"&&!together.test(rel))w*=.2;
  if(tag==="work"&&(setting==="office"||/仕事|同僚|上司|部下|取引先|師弟/.test(rel)))w*=2;
  if(tag==="past"&&/腐れ縁|幼なじみ|長年|昔から/.test(rel))w*=3;
  if(tag==="known"&&/友人|親友|相棒|友情/.test(rel))w*=2;
  if(tag==="rival"&&/好敵手|敵同士|ライバル|犬猿/.test(rel))w*=2;
  if(tag==="hero"&&/夢主側の片想い|夢主だけ恋心/.test(rel)||
     tag==="cast"&&/キャラ側の片想い|キャラだけ恋心/.test(rel))w*=3;
  if(tag==="strange"&&place!=="fantasy"&&!/奇妙|因縁|運命/.test(rel))w*=.45;
  return w;
}
const friendship="恋愛には発展しない友情";
const requiresDating=x=>encounterInfo.get(x)?.tag==="couple"||/恋人になって|恋人と会い|恋人と久しぶり/.test(x);
function encounterClash(rel,x,mood="",extra=""){
  const info=encounterInfo.get(x),tag=info?.tag;
  if(starts.test(rel)&&(tag==="known"||tag==="past"||tag==="hero"||tag==="cast"||info?.prior||
    /会えなかった|数日ぶり|贈ったプレゼント|待ち合わせ|迎えに来|電話をかける|深夜に電話|同じベッド|記念日|髪型を変え|見送りの|誕生日をキャラが覚えて|借りた服/.test(x)))return true;
  if(starts.test(x)&&/かつての相棒|昔なじみ|約束の期限|謝罪を待って|友人|腐れ縁|別れを知って|二人の別れ/.test(rel))return true;
  if(tag==="past"&&/数か月|知り合ったばかり|名前しか|顔見知り/.test(rel))return true;
  if(requiresDating(x)&&/初対面|初めて会う|片想い|恋人未満|付き合う直前|復縁|元恋人|偽装恋人|まだ恋心はない|無自覚|だけ恋心|脈がない|返事|保留|知り合ったばかり|顔見知り/.test(rel))return true;
  if(/夢主側の片想い/.test(rel)&&tag==="cast"||/キャラ側の片想い/.test(rel)&&tag==="hero")return true;
  if(starts.test(rel+x)&&/小さな習慣|普段の口癖|何度もぶり返す|気心の知れた|気軽に話せる|会えた嬉しさ/.test(extra+mood))return true;
  if((tag==="hero"||tag==="cast")&&/まだ恋心はない/.test(rel))return true;
  if(rel.includes(friendship)&&(
    tag==="hero"||tag==="cast"||info?.categoryName==="恋人・デート"||requiresDating(x)||
    /初デート|告白しよう|告白された直後|付き合うことになった|本気の「好き」|惹かれ合う/.test(x)||
    /キス|欲情|前戯|押し倒|告白|好きとは|ときめ|色気|独占欲|嫉妬|好意に確信|(?:相手|キャラ)の好意|壁ドン|甘く危険/.test(mood+extra)))return true;
  return false;
}
const scale=x=>/事件|命を懸け|命懸け|絶体絶命|救出|戦い|決戦|戦闘|謎を|別離|頭脳戦|襲撃|追跡/.test(x)?3:/喧嘩|看病|告白|嫉妬|秘密|再会|仲直り/.test(x)?2:1;
const themes=[/雨|傘|夕立/,/冬|雪|寒|手袋/,/夏|暑|花火/,/食事|料理|食べ|飲み|お茶/,/眠|寝|ベッド/,/キス|唇/,/手を|指先|接触|触れ|抱き/,/嫉妬|独占/,/電話|連絡|通話|メッセージ/,/別れ|見送|帰り/,/甘|ときめき/,/切な|寂し|物悲し/,/緊張|緊迫|危険/,/視線|目が|目を/];
function theme(k,x){
  if(k==="relationship")return axis(x.split(" ＋ ")[0]);
  if(k==="situation"&&encounterInfo.has(x))return encounterInfo.get(x).categoryName;
  if(k==="extra"&&Object.hasOwn(openIdeas,x))return "おまかせ";
  return themes.find(re=>re.test(x));
}
const noTouch=/触れそうで触れない|触れないで|接触なし|接触禁止/;
// A one-sided restriction still lets the other person answer sincerely.
const spokenLove="冗談で「好き」と言ったら、本気の「好き」が返ってくる";
const unspokenLove=new Set(["どちらも好きとは言わない","好意をはっきり言葉にはしない"]);
const loveWordsClash=d=>d.situation===spokenLove&&unspokenLove.has(d.extra);
const contact=/キス(?!寸前|を我慢|の直前)|手を取る|握り返す|手を繋|手をつな|触れる|触れた|接触を|接触が|抱き(?!しめそう)|密着|撫で|掴|押し倒|手を離|指を絡め|手を添え/;
function clashes(d){
  return loveWordsClash(d)||incompatible(d.relationship,d.situation)||encounterClash(d.relationship,d.situation,d.mood,d.extra)||
    (starts.test(d.relationship+d.situation)&&!/(手紙を交わして|オンラインで仲良く)/.test(d.relationship+d.situation)&&
      /キス|いつもより近い|会えなかった|前に交わした/.test(d.extra))||
    (noTouch.test(d.mood+d.extra)&&contact.test(d.situation+d.extra))||
    (starts.test(d.relationship+d.situation)&&/以前の会話|会えなかった時間|普段の呼び方|外見の変化/.test(d.extra));
}
function weighted(list,weight){
  const weights=list.map(weight);
  let n=Math.random()*weights.reduce((a,b)=>a+b,0);
  for(let i=0;i<list.length;i++)if((n-=weights[i])<0)return list[i];
  return list.at(-1);
}
function choose(s,k,options,d,out,cast){
  const fresh=options.filter(x=>x!==s.draft[k]&&!out.some(p=>p[k]===x));
  const other=options.filter(x=>x!==s.draft[k]);
  let list=fresh.length?fresh:other.length?other:options;
  if(k==="extra"){
    const free=list.filter(x=>Object.hasOwn(openIdeas,x)),explicit=list.filter(x=>!Object.hasOwn(openIdeas,x));
    if(free.length&&explicit.length)list=Math.random()<.2?free:explicit;
  }
  const recent=[s.draft,...s.history.slice(0,5).map(h=>h.draft)];
  const similar=[...out,...recent.slice(0,3)].map(p=>theme(k,p[k]));
  const scene=scale(d.situation);
  const setting=stockSetting(s),place=region(s,cast.get(d.character),setting);
  return weighted(list,x=>{
    let weight=(k==="character"?cast.get(x)?.favorite:s.prefs?.[k]?.[x]==="fav")?3:1;
    if(k==="situation")weight*=sceneWeight(x,d.relationship,setting,place);
    if(recent.some(p=>p[k]===x))weight*=.18;
    const tag=theme(k,x);
    if(tag&&similar.includes(tag))weight*=.38;
    if(k==="extra"||k==="mood"){
      if(scale(x)===3&&scene===1)weight*=.08;
      if(scale(x)===2&&scene===1)weight*=.65;
      if(k==="extra"&&/ほのぼの|穏やか|コミカル/.test(d.mood)&&scale(x)===3)weight*=.25;
      if(/傘を/.test(x)&&!/雨|傘/.test(d.situation))weight*=.1;
      if(/夏|暑/.test(d.situation)&&/冬|寒/.test(x)||/冬|寒/.test(d.situation)&&/夏|暑/.test(x))weight*=.08;
    }
    return weight;
  });
}
