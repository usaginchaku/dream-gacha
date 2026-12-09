"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("fs");
const path=require("path");
const root=path.resolve(__dirname,"..");
const p=require("../src/app-prompts.js");
const domain=require("../src/app-domain.js");
const storage=require("../src/app-storage.js");
const {makeApp,run}=require("./helpers/app-harness.js");
const json=(app,code)=>JSON.parse(run(app,`JSON.stringify(${code})`));

function recipeApp(){
 const a=makeApp();a.context.confirm=()=>true;
 run(a,`load();state.characters=[normalize({id:'c1',name:'人物',work:'作品'})];state.characterId='c1';state.conditionEditMode=true;state.values={relationship:'同僚',situation:'雨宿り',mood:'穏やか',extra:''};state.promptDraftSnapshot=null;state.promptSettings=DreamGachaContext.emptySettings();state.promptSelection=DreamGachaContext.emptySelection();state.promptOutput=DreamGachaContext.emptyOutput();renderPoolEditors();DreamGachaRecipe.init();`);
 run(a,String.raw`for(const key of DreamGachaData.SNAPSHOT_KEYS)$('#pool-'+key).value=state.pools[key].join('\n');`);
 return a;
}

test("Ver.0.2.0 is the bundled standard and headerVersion reads it",()=>{
 const a=makeApp();
 const canonical=fs.readFileSync(path.join(root,"prompts/dream-novel-0.2.0.md"),"utf8").replace(/\r\n/g,"\n").trimEnd();
 assert.equal(run(a,"DEFAULT_BASE_PROMPT"),canonical);
 assert.equal(run(a,"DreamGachaPrompts.headerVersion(DEFAULT_BASE_PROMPT)"),"0.2.0");
 assert.equal(p.headerVersion(canonical),"0.2.0");
 assert.equal(run(a,"DreamGachaData.SETTINGS_VERSION"),48);
 // The previous standard stays available for migration of exact matches.
 const previous=fs.readFileSync(path.join(root,"prompts/dream-novel-0.1.4.1.md"),"utf8").replace(/\r\n/g,"\n").trimEnd();
 assert.equal(run(a,"PREVIOUS_BASE_PROMPT_0141"),previous);
 assert.equal(run(a,"LEGACY_BASE_PROMPTS.includes(PREVIOUS_BASE_PROMPT_0141)"),true);
 assert.equal(run(a,"prepareSettings({version:47,characters:[],pools:{},basePrompt:PREVIOUS_BASE_PROMPT_0141},false).basePrompt===DEFAULT_BASE_PROMPT"),true);
 // A customised 0.1.4.1 text is user-owned and never auto-replaced.
 assert.equal(run(a,"prepareSettings({version:47,characters:[],pools:{},basePrompt:PREVIOUS_BASE_PROMPT_0141+'\\n自分の追加'},false).basePrompt"),previous+"\n自分の追加");
});

test("formatPrompt appends exactly the selected LLM tail block",()=>{
 const a=makeApp();
 // In the app these constants are globals from seed-data.js; mirror that for
 // the standalone domain module, using the real bundled texts.
 globalThis.PROMPT_VARIANT_BLOCKS=json(a,"PROMPT_VARIANT_BLOCKS");
 const blocks=globalThis.PROMPT_VARIANT_BLOCKS;
 assert.deepEqual(Object.keys(blocks),["generic","gemini","chatgpt","claude","muse"]);
 const base={basePrompt:run(a,"DEFAULT_BASE_PROMPT"),character:{name:"A"},relationship:"恋人",situation:"雨",mood:"甘い",extra:"夜"};
 for(const [variant,block] of Object.entries(blocks)){
  const out=domain.formatPrompt({...base,promptVariant:variant});
  if(block){assert.ok(out.endsWith(block+"\n"),variant);assert.ok(out.indexOf("### 出力")<out.indexOf(block),variant);}
  else assert.equal(out.includes("じっくり書き切ってください"),false);
 }
 // Unknown or missing variant ids append nothing.
 const plain=domain.formatPrompt(base);
 assert.equal(domain.formatPrompt({...base,promptVariant:"unknown-ai"}),plain);
 assert.equal(domain.formatPrompt({...base,promptVariant:"generic"}),plain);
 delete globalThis.PROMPT_VARIANT_BLOCKS;
});

test("wrapCodeBlock swaps only the bundled output clause",()=>{
 const a=makeApp();
 globalThis.CODE_BLOCK_OUTPUT_INSTRUCTION=run(a,"CODE_BLOCK_OUTPUT_INSTRUCTION");
 const base={basePrompt:run(a,"DEFAULT_BASE_PROMPT"),character:{name:"A"},relationship:"恋人",situation:"雨",mood:"甘い",extra:"夜"};
 const instruction=globalThis.CODE_BLOCK_OUTPUT_INSTRUCTION;
 const off=domain.formatPrompt(base);
 assert.ok(off.includes("コードブロックは使わないでください"));assert.equal(off.includes(instruction),false);
 const on=domain.formatPrompt({...base,wrapCodeBlock:true});
 assert.ok(on.includes(instruction));assert.equal(on.includes("コードブロックは使わないでください"),false);
 // The rest of the output section survives the swap.
 assert.ok(on.includes("短編小説らしいタイトルを置いてください"));
 // A custom base prompt without the bundled clause is left untouched.
 const custom={...base,basePrompt:"独自の固定文\n\n（ここに今回の条件が入ります）\n\n自由な出力指定"};
 assert.equal(domain.formatPrompt({...custom,wrapCodeBlock:true}),domain.formatPrompt(custom));
 delete globalThis.CODE_BLOCK_OUTPUT_INSTRUCTION;
});

test("splitNovelPaste strips a matching code fence before splitting",()=>{
 assert.deepEqual(p.splitNovelPaste("```text\n題名\n本文です\n```"),{title:"題名",body:"本文です"});
 assert.deepEqual(p.splitNovelPaste("```\n題名\n\n　本文😀\n```\n"),{title:"題名",body:"\n　本文😀"});
 assert.deepEqual(p.splitNovelPaste("```text\r\n題名\r\n本文\r\n```"),{title:"題名",body:"本文"});
 // Plain pastes behave exactly as before, byte-for-byte.
 assert.deepEqual(p.splitNovelPaste("題名\n\n　本文😀\n"),{title:"題名",body:"\n　本文😀\n"});
 // Unmatched or partial fences are not stripped.
 assert.deepEqual(p.splitNovelPaste("```text\n題名だけ"),{title:"```text",body:"題名だけ"});
 assert.deepEqual(p.splitNovelPaste("```text\n題名\n本文"),{title:"```text",body:"題名\n本文"});
 assert.deepEqual(p.splitNovelPaste("題名\n本文\n```"),{title:"題名",body:"本文\n```"});
});

test("promptVariant defaults to generic for legacy records and validates in settings",()=>{
 assert.equal(p.promptVariantOf(undefined),"generic");
 assert.equal(p.promptVariantOf({}),"generic");
 assert.equal(p.promptVariantOf({promptVariant:"gemini"}),"generic"); // node context has no seed-data ids; harness covers the real lookup
 const a=makeApp();
 assert.equal(run(a,"DreamGachaPrompts.promptVariantOf({})"),"generic");
 assert.equal(run(a,"DreamGachaPrompts.promptVariantOf({promptVariant:'gemini'})"),"gemini");
 assert.equal(run(a,"DreamGachaPrompts.promptVariantOf({promptVariant:'unknown-ai'})"),"generic");
 // Settings round-trip: defaults fill in, stored values survive, bad types fail.
 const plain=storage.plainSettings({characters:[],pools:{}});
 assert.equal(plain.promptVariant,"generic");assert.equal(plain.wrapCodeBlock,false);
 const kept=storage.plainSettings({characters:[],pools:{},promptVariant:"claude",wrapCodeBlock:true});
 assert.equal(kept.promptVariant,"claude");assert.equal(kept.wrapCodeBlock,true);
 assert.throws(()=>storage.validateSettings({characters:[],pools:{},wrapCodeBlock:"yes"}),/コードブロック設定/);
 // A legacy backup without the new fields restores cleanly.
 const legacy={characters:[],pools:{},presets:[],basePrompt:"旧標準"};
 const backup=storage.makeBackup(legacy,[{id:"n",body:"本文",snapshot:{prompt:"完成"}}]);
 const decoded=storage.validateBackup(JSON.parse(JSON.stringify(backup)));
 assert.equal(decoded.novels[0].promptVariant,undefined);
 assert.equal(p.novelExport(decoded.novels[0]).novel.promptVariant,"generic");
 const withVariant=storage.makeBackup(legacy,[{id:"n2",body:"本文",promptVariant:"gemini",snapshot:{prompt:"完成",promptVariant:"gemini"}}]);
 assert.equal(storage.validateBackup(JSON.parse(JSON.stringify(withVariant))).novels[0].promptVariant,"gemini");
 assert.throws(()=>{const bad=JSON.parse(JSON.stringify(withVariant));bad.data.novels[0].promptVariant=42;storage.validateBackup(bad)},/promptVariant/);
});

test("generation flow records the variant on the draft and the saved novel",async()=>{
 const a=recipeApp();
 a.get("#promptVariant").value="gemini";a.get("#promptVariant").listeners.change({target:{value:"gemini"}});
 assert.equal(run(a,"state.promptVariant"),"gemini");
 assert.equal(run(a,"buildPrompt(false)"),true);
 const output=a.get("#output").value;
 assert.ok(output.endsWith(run(a,"PROMPT_VARIANT_BLOCKS.gemini")+"\n"));
 assert.equal(run(a,"state.promptDraftSnapshot.promptVariant"),"gemini");
 assert.equal(run(a,"DreamGachaRecipe.isCurrent()"),true);
 // Switching the target makes the previous output stale instead of silently reusing it.
 a.get("#promptVariant").value="claude";a.get("#promptVariant").listeners.change({target:{value:"claude"}});
 assert.equal(run(a,"DreamGachaRecipe.isCurrent()"),false);
 a.get("#promptVariant").value="gemini";a.get("#promptVariant").listeners.change({target:{value:"gemini"}});
 // The wrap toggle swaps the output instruction in the next build.
 a.get("#wrapCodeBlock").checked=true;a.get("#wrapCodeBlock").listeners.change({target:{checked:true}});
 assert.equal(run(a,"buildPrompt(false)"),true);
 assert.ok(a.get("#output").value.includes(run(a,"CODE_BLOCK_OUTPUT_INSTRUCTION")));
 assert.equal(run(a,"state.promptDraftSnapshot.wrapCodeBlock"),true);
 // Saving to the bookshelf records the variant used at generation time.
 run(a,"novelPut=async n=>{globalThis.__savedNovel=n};refreshNovelCache=async()=>[];renderNovelList=()=>{};showToast=()=>{};");
 a.get("#novelBody").value="本文";
 await run(a,"saveNovelArchive()");
 assert.equal(run(a,"__savedNovel.promptVariant"),"gemini");
 assert.equal(run(a,"__savedNovel.snapshot.promptVariant"),"gemini");
});
