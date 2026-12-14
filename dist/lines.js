"use strict";
// Prefer complete phrases, but keep emergency breaks for very narrow columns.
// Offsets are UTF-16 so they can also be used directly by a browser Range.
const segmentJa=granularity=>typeof Intl.Segmenter==="function"?new Intl.Segmenter("ja",{granularity}):null;
const jaWords=segmentJa("word"),jaChars=segmentJa("grapheme");
function breakCost(left,right,word,name){
  if(!right)return 0;
  if(/^[、。，．？！：；・ーっゃゅょぁぃぅぇぉッャュョァィゥェォ々）〉」』】)／]/.test(right)||/[（〈「『【(]$/.test(left))return 200;
  if(/[、。！？／\s]$/.test(left))return 0;
  if(name==="work"){
    if(/^\s/.test(right)||/[a-zA-Z0-9]$/.test(left)&&/^[a-zA-Z0-9]/.test(right))return 100;
    if(/[一-龠ァ-ヺ]$/.test(left)&&/^[A-Za-z]/.test(right))return 2;
    if(/・$/.test(left)||/ッ[ァ-ヺ]$/.test(left))return 6;
    return word?24:38;
  }
  if(name){
    if(/^[（(]/.test(right)||/・$/.test(left))return 0;
    if(/[（(][^）)]*$/.test(left)&&right.includes("部"))return 90;
    return word?26:40;
  }
  // Japanese dictionaries differ on where compound verbs and their endings split.
  if(/[ぁ-ん]$/.test(left)&&/^(?:合[ういえわっ]|続け|始め|直[すし]|返[すし]|込[むみ]|出[すし])/.test(right))return 75;
  if(/[うくぐすつぬぶむる]$/.test(left)&&/^[一-龠]/.test(right))return 1;
  if(/^(?:が|を|に|の|で|へ|は|も|な(?!る|っ|り)|と|よう|から|まで|だけ|きり|られ|れる|する|した|せず|ない|いる)/.test(right))return 55;
  if(!word)return 75;
  if(/(?:て|で|た|に|は|を|が|も|と|へ|ず|から|まで|よう|けど|たら|ながら)$/.test(left))return 1;
  if(/^[ぁ-ん]/.test(right))return 18;
  return 5;
}
function linePlan(text,position,width,name=false){
  const boundaries=new Set(jaWords?Array.from(jaWords.segment(text),x=>x.index):[]);
  const offsets=jaChars?Array.from(jaChars.segment(text),x=>x.index):[];
  if(!jaChars){let i=0;for(const ch of text){offsets.push(i);i+=ch.length}}
  offsets.push(text.length);
  const x=offsets.map(position),best=[{cost:0,lines:[]}];
  for(let j=1;j<offsets.length;j++){
    const at=offsets[j],penalty=breakCost(text.slice(0,at),text.slice(at),!jaWords||boundaries.has(at),name);
    for(let i=j-1;i>=0;i--){
      const used=x[j]-x[i];
      if(used>width&&i<j-1)break;
      const cost=best[i].cost+40+penalty+32*(1-used/width)**2+(j-i===1?45:0);
      if(!best[j]||cost<best[j].cost)best[j]={cost,lines:[...best[i].lines,text.slice(offsets[i],at)]};
    }
  }
  return best.at(-1);
}

// Measure the actual font once. Only insert visual line breaks, never edit the draft.
function layoutText(node,name){
  const text=node.textContent;
  node.style.fontSize="";
  node.textContent=text;
  if(!text||text.length>96||!node.clientWidth)return;
  node.classList.add("measuring");
  const width=node.clientWidth-1,base=parseFloat(getComputedStyle(node).fontSize);
  const range=document.createRange();
  range.setStart(node.firstChild,0);
  const positions=new Map();
  const position=i=>{
    if(!positions.has(i)){
      range.setEnd(node.firstChild,i);
      positions.set(i,range.getBoundingClientRect().width);
    }
    return positions.get(i);
  };
  if(position(text.length)<=width){
    node.classList.remove("measuring");
    return;
  }
  let plan=linePlan(text,position,width,name);
  // Shrink a long name slightly if that avoids splitting a surname or a series tag.
  if(name===true&&plan.lines.length>1){
    for(let size=Math.ceil(base)-1;size>=Math.max(14,base*.78);size--){
      const next=linePlan(text,i=>position(i)*size/base,width,true);
      if(next.cost+12<plan.cost){
        node.style.fontSize=size+"px";
        plan=next;
      }
    }
  }
  node.classList.remove("measuring");
  node.replaceChildren();
  plan.lines.forEach((line,i)=>{
    if(i)node.append(document.createElement("br"));
    node.append(line);
  });
}
// A title always gets its full width. Keep short series labels together.
function layoutWork(node){
  if(!node)return;
  const {work,series}=node.dataset;
  if(!work)return;
  node.textContent=work;
  layoutText(node,"work");
  if(!series||node.querySelector("br"))return;
  const full=work+" / "+series;
  node.textContent=full;
  node.classList.add("measuring");
  const fits=node.scrollWidth<=node.clientWidth;
  node.classList.remove("measuring");
  if(!fits)node.replaceChildren(work,document.createElement("br"),series);
}
function fitConditions(){
  const rows=document.querySelector("#rows"),name=rows.querySelector("strong");
  if(!name||!rows.clientWidth)return;
  const conditions=Array.from(rows.querySelectorAll(".condition"));
  layoutText(name,true);
  layoutWork(rows.querySelector("small"));
  for(const el of conditions){
    el.style.webkitLineClamp="unset";
    layoutText(el,false);
  }
  const nameHeight=name.parentElement.offsetHeight+8;
  const heights=conditions.map(el=>el.offsetHeight+7);
  const minimum=rows.clientHeight<240?34:44;
  // Share spare height with longer conditions. Only clamp the secondary rows.
  const required=heights.map(h=>Math.max(minimum,h));
  const fitsAll=nameHeight+required.reduce((a,b)=>a+b,0)<=rows.clientHeight;
  rows.style.gridTemplateRows=[nameHeight,...required.map(h=>fitsAll?h:minimum)]
    .map(h=>"minmax("+h+"px,1fr)").join(" ");
  for(const el of conditions){
    const line=parseFloat(getComputedStyle(el).lineHeight);
    el.style.webkitLineClamp=Math.max(1,Math.floor((el.closest(".row").clientHeight-4)/line));
  }
}
