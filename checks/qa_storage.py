"""Local-only synthetic QA. Requires Python 3.10+, playwright, chromium."""
import hashlib
import json
from argparse import ArgumentParser
from datetime import datetime, timedelta, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def opened(context, url):
    p = context.new_page()
    p.set_default_timeout(15000)
    p.on('dialog', lambda d: d.accept())
    p.goto(url)
    ready(p)
    return p


def ready(p):
    p.wait_for_function('!loading')
    assert p.evaluate('storageReady')


def action(p, name, key=None):
    selector = f'[data-act="{name}"]'
    if key is not None:
        selector += f'[data-id="{key}"]'
    if p.locator('dialog[open]').count():
        selector = 'dialog ' + selector
    p.locator(selector).click()


def verify_disk(p):
    assert p.evaluate('''async()=>{
      await writeQueue;
      return JSON.stringify(await transact())===JSON.stringify(s)
    }''')


def conflict(p, context, url, baseline):
    q = opened(context, url)
    action(p, 'save')
    p.fill('#novel', '追加した作品')
    action(p, 'saveBook')
    p.wait_for_function('s.books.length===1')
    verify_disk(p)
    action(q, 'lock', 'character')
    q.evaluate('async()=>{await writeQueue}')
    if not baseline:
        q.wait_for_function('toast.textContent.includes("別のタブ")')
        # A second save on a stale tab must still be denied.
        action(q, 'save')
        q.fill('#novel', '別の作品')
        action(q, 'saveBook')
        q.wait_for_function('!dlg.inert')
        assert q.input_value('#novel') == '別の作品'
    p.reload()
    ready(p)
    print('stale tab, saved books after reload:', p.evaluate('s.books.length'))
    assert p.evaluate('s.books.map(b=>b.body)') == ([] if baseline else ['追加した作品'])
    q.close()


def sequence(p, *names):
    for name in names:
        action(p, name)


def export(p):
    sequence(p, 'menu', 'settings', 'backup')
    before = p.evaluate('Date.now()/1000')
    with p.expect_download() as event:
        action(p, 'export')
    file = event.value
    print(file.suggested_filename, file.path().stat().st_size, 'bytes')
    timestamp = datetime.strptime(file.suggested_filename, 'yume-gacha-%Y-%m-%d_%H-%M-%S.json')
    stamp = timestamp.replace(tzinfo=timezone(timedelta(hours=9))).timestamp()
    assert before - 1 <= stamp <= p.evaluate("Date.now()/1000")
    raw = file.path().read_bytes()
    action(p, 'close')
    return raw


def choose(p, raw):
    p.set_input_files('#file', {'name': 'qa.json', 'mimeType': 'application/json', 'buffer': raw})
    p.wait_for_function('document.querySelector("#info").textContent.length>0')


def restore(p, raw):
    sequence(p, 'menu', 'settings', 'backup')
    choose(p, raw)
    assert p.locator('[data-act=import]').count(), p.locator('#info').inner_text()
    action(p, 'import')
    p.wait_for_function('!dlg.open')
    verify_disk(p)


def legacy(p, url):
    # Real legacy app's default state, old IndexedDB and export path.
    p.goto(url + 'legacy.html')
    p.wait_for_function('state.characters.length>0')
    p.evaluate(r'''async()=>{
      state.protagonistProfile='珊瑚の街の出身。\nお茶が好き。';
      document.querySelector('#protagonistProfile').value=state.protagonistProfile;
      const snapshot=snapshotCurrentConditions();
      state.presets=[{id:"old-condition",name:"以前の条件",snapshot}];
      await novelPut({id:"old",title:"雨の灯台",body:"古い小説\n第二段落",memo:"旧版のメモ",
        favorite:true,createdAt:new Date().toISOString(),snapshot,promptSnapshot:"旧版の完成文"});
    }''')
    with p.expect_download() as event:
        p.evaluate('exportFullBackup()')
    raw = event.value.path().read_bytes()
    old = json.loads(raw)
    assert old['version'] == 4 and old['schema'] == 'dream-gacha.full-backup'
    print('legacy backup:', len(old['data']['characters']), old['data']['protagonistProfile'])
    p.goto(url)
    ready(p)
    restore(p, raw)
    print('legacy cast after import', p.evaluate('s.cast.length'))
    assert p.evaluate('s.books.length===2 && s.notes.every(n=>!n.enabled)')
    assert p.evaluate('s.hero') == old['data']['protagonistProfile']
    bid = p.evaluate('s.books.find(b=>b.favorite).id')
    sequence(p, 'menu', 'shelf')
    action(p, 'read', bid)
    assert p.locator('.reader').text_content() == '古い小説\n第二段落'
    assert p.input_value('#saved') == '旧版の完成文'
    sequence(p, 'close', 'menu', 'settings', 'personas', 'editPersona', 'copyCommon')
    p.fill('#nickname', '港町')
    p.fill('#bio', p.input_value('#bio')+'\n港町に移住。')
    sequence(p, 'savePersona')
    p.wait_for_function('s.personas.length===1')
    pid = p.evaluate('s.personas[0].id')
    action(p, 'editPersona', pid)
    sequence(p, 'compareCommon')
    assert p.input_value('#profileMode') == 'inherit'
    sequence(p, 'savePersona')
    p.wait_for_function('s.personas[0].mode==="inherit"')
    action(p, 'useDefault', pid)
    action(p, 'close')
    assert '港町に移住。' in p.evaluate('compose(s)')
    data = export(p)
    restore(p, data)
    assert json.loads(data)['data'] == p.evaluate('s')
    print('legacy roundtrip ok')


def fault_injection(p, baseline):
    # Faults at the IndexedDB API boundary. Never fill a disk or touch a real profile.
    action(p, 'lock', 'character')
    verify_disk(p)
    p.evaluate('''()=>{
        const put=IDBObjectStore.prototype.put;
        window.qaFails=['AbortError'];
        IDBObjectStore.prototype.put=function(...args){
            if(qaFails.length)throw new DOMException("simulated",qaFails.shift());
            return put.apply(this,args)
        };
        for(let i=0; i<21; ++i)document.querySelector('[data-act="lock"][data-id="character"]').click();
    }''')
    verify_disk(p)
    assert p.evaluate('!s.locks.character && qaFails.length===0')
    p.evaluate('qaFails.push("QuotaExceededError")')
    action(p, 'save')
    p.fill('#novel', '容量不足でも入力欄を維持')
    action(p, 'saveBook')
    p.wait_for_function('!dlg.inert && toast.textContent.includes("空き容量")')
    assert p.input_value('#novel') == '容量不足でも入力欄を維持'
    assert p.evaluate('s.books.length') == 0
    verify_disk(p)
    p.evaluate('''()=>{
        const original=transact;
        transact=async data=>{
            if(data)await new Promise(resolve=>{window.qaRelease=resolve});
            return original(data)
        };
        window.qaRestore=()=>{transact=original;qaRelease()}
    }''')
    action(p, 'saveBook')
    p.wait_for_function('dlg.inert && window.qaRelease!==undefined')
    p.keyboard.press("Escape")
    assert p.evaluate('dlg.open && s.books.length===0')
    p.evaluate('qaRestore()')
    p.wait_for_function('!dlg.open && s.books.length===1')
    verify_disk(p)
    sequence(p, 'menu', 'settings', 'backup')
    raw = p.evaluate('JSON.stringify({schema:"yume-gacha.starlit",version:2,data:initial()})')
    choose(p, raw.encode())
    p.evaluate('qaFails.push("AbortError","AbortError")')
    action(p, 'import')
    p.wait_for_function('!dlg.inert && toast.textContent.includes("保存できません")')
    assert p.evaluate('dlg.open && s.books.length===1')
    verify_disk(p)
    print('retry, quota, mid-save Escape, rollback ok')
    action(p, 'close')
    p.evaluate('qaFails.push("QuotaExceededError")')
    sequence(p, 'menu', 'settings', 'writing')
    p.fill('#style', '会話を少なく。')
    action(p, 'saveWriting')
    p.wait_for_function('toast.textContent.includes("空き容量")')
    saved = p.evaluate('''async()=>{
        await writeQueue;
        return [s.style,(await transact()).style];
    }''')
    print('writing on quota, memory and disk:', saved)
    assert saved == ['会話を少なく。' if baseline else '', '']
    if not baseline:
        assert p.input_value('#style') == '会話を少なく。'
        action(p, 'saveWriting')
        p.wait_for_function('s.style==="会話を少なく。"')
        verify_disk(p)
    # One simulated read failure. Next reload must recover the existing shelf.
    p.add_init_script('''if(!sessionStorage.qaOnce){
      sessionStorage.qaOnce=true;
      IDBFactory.prototype.open=()=>{throw new DOMException("simulated","SecurityError")};
    }''')
    p.reload()
    p.wait_for_function('!loading && !storageReady')
    assert p.evaluate('s.books.length===0')
    action(p, 'roll')
    p.wait_for_function('toast.textContent.includes("一時モード")')
    assert len(export(p)) > 0
    p.reload()
    ready(p)
    assert p.evaluate('s.books.length===1')
    print('temporary mode and recovery ok')


def check_files(p, baseline):
    action(p, 'lock', 'character')
    verify_disk(p)
    # Each revision exercises File.text, preview and replacement, not just readBackup.
    for version in range(1, 5):
        raw = p.evaluate('''version=>{
            const d=initial();
            d.hero="灯台守。";
            if(version===1){
              delete d.profileRevision;delete d.personas;delete d.presets;
            }else{
              d.profileRevision=version;
              const profile={id:"p",name:"岬",mode:"inherit",body:"夜明け。",auto:false,work:"",
                series:"",char:"",stage:"",world:"",includeWork:false,overrides:{}};
              if(version>=3)profile.intro="船旅。";
              if(version===4){
                delete d.hero;
                d.heroBlocks=[{id:"a",title:"分類",body:"灯台守。"},{id:"b",title:"",body:"旅人。",inline:true}];
                profile.overrides.a={action:"replace",body:"船長。"};
              }
              d.personas=[profile];d.defaultPersona="p";
              d.presets=[{id:"style",name:"港",auto:false,persona:"p"}];
              d.draft.preset="style";
            }
            return JSON.stringify({schema:"yume-gacha.starlit",version,data:d});
        }''', version)
        restore(p, raw.encode())
        assert p.evaluate('s.profileRevision') == max(2, version)
        expected = ['灯台守。', '灯台守。\n夜明け。', '船旅。\n灯台守。\n夜明け。', '船旅。\n船長。旅人。\n夜明け。'][version-1]
        assert p.evaluate('profiles(s).common') == expected
        assert expected in p.evaluate('compose(s)')
        compare(p, export(p))
    print('v1-v4 files ok')
    sequence(p, 'menu', 'settings', 'backup')
    for case in ['incomplete','bad','future','duplicate','profile','block','link','old3',
                 'old-missing','old-body','old-duplicate','old-snap','old-pair','default','preset','stage']:
        raw = p.evaluate('''k=>{
            const d=copy(s),x={schema:"yume-gacha.starlit",version:4,data:d};
            switch(k){
              case "bad":return "{";
              case "incomplete":delete d.books;break;
              case "future":x.version=5;break;
              case "duplicate":d.cast.push(copy(d.cast[0]));break;
              case "profile":d.personas.push(copy(d.personas[0]));break;
              case "block":d.personas[0].overrides.zz={action:"exclude"};break;
              case "link":d.presets[0].persona="gone";break;
              case "default":d.defaultPersona="gone";delete d.draft.preset;break;
              case "preset":d.draft.preset="gone";break;
              case "stage":d.stage="gone";break;
              default:{
                x.schema="dream-gacha.full-backup";
                x.data={characters:[d.cast[0]]};
                if(k==="old3"){x.version=3;x.data.novels=[]}
                if(k==="old-snap"){x.data.novels=[];x.data.presets=[{id:"a"}]}
                if(k==="old-pair"){x.data.novels=[];x.data.presets=[{id:"a",snapshot:{}},{id:"a",snapshot:{}}]}
                if(k==="old-body")x.data.novels=[{id:"a",body:0}];
                if(k==="old-duplicate")x.data.novels=[{id:"a",body:"甲"},{id:"a",body:"乙"}];
              }
            }
            return JSON.stringify(x)
        }''', case)
        # Previous preview text can remain until file.text() resolves.
        p.evaluate('document.querySelector("#info").textContent=""')
        choose(p, raw.encode())
        accepted = bool(p.locator('[data-act=import]').count())
        print(case, 'accepted' if accepted else 'rejected')
        if case in ['incomplete','bad','future','duplicate','profile','block','link','old3']:
            assert not accepted, case
        if case.startswith('old-'):
            assert accepted == baseline, case
    action(p, 'close')
    verify_disk(p)


def heavy(p):
    sequence(p, 'menu', 'settings', 'personas', 'editPersona')
    p.fill('#nickname', '夜道')
    p.fill('#bio', '夜の散歩が好き。')
    action(p, 'savePersona')
    p.wait_for_function('s.personas.length===1')
    pid = p.evaluate('s.personas[0].id')
    sequence(p, 'back', 'presets')
    stages = p.evaluate('s.stages.slice(0,2).map(t=>t.id)')
    for i, stage in enumerate(stages):
        action(p, 'editPreset', '')
        p.locator('#conditions summary').click()
        p.select_option('#stage', stage)
        p.select_option('#persona', pid)
        p.select_option('#voice', ['映画的', '文学的'][i])
        action(p, 'savePreset')
    assert p.evaluate('s.presets.length') == 2
    sequence(p, 'close', 'menu', 'notes', 'editNote')
    p.fill('#memo', '風向きを読む。')
    p.select_option('#scope', stages[1])
    sequence(p, 'saveNote', 'close')
    for i, stage in enumerate(stages):
        action(p, 'world')
        p.select_option('#stage', stage)
        action(p, 'setStage')
        prompt = p.evaluate('compose(s)')
        assert ['映画的', '文学的'][i] in prompt and '夜の散歩' in prompt
        assert ('風向きを読む' in prompt) == bool(i)
    action(p, 'extra')
    p.fill('#free', '街灯を描いて。')
    sequence(p, 'extraSave', 'prompt')
    original = p.input_value('#result')
    assert '街灯を描いて。' in original
    prompt = original + '\n手直し。'
    p.fill('#result', prompt)
    action(p, 'save')
    p.fill('#novel', '```text\n# 架空題\n本文 <窓> & "海"\n```')
    action(p, 'split')
    assert p.input_value('#title') == '架空題'
    p.fill('#memo', '保存して編集する')
    p.check('#liked')
    action(p, 'saveBook')
    p.wait_for_function('!dlg.open')
    sequence(p, 'save', 'saveBook')
    p.wait_for_function('!dlg.open')
    assert p.evaluate('s.books.map(b=>b.prompt)') == [prompt, prompt]
    sequence(p, 'menu', 'shelf')
    action(p, 'bookTab', 'fav')
    assert p.locator('#list .entry').count() == 1
    key = p.evaluate('s.books[1].id')
    action(p, 'read', key)
    assert p.locator('article').text_content() == '本文 <窓> & "海"'
    assert p.locator('article *').count() == 0
    action(p, 'save', key)
    p.fill('#memo', 'ユニークな記録')
    action(p, 'saveBook')
    with p.expect_download() as event:
        action(p, 'exportBook')
    assert event.value.path().read_text() == f'架空題\n\n本文 <窓> & "海"\n\nユニークな記録\n\n{prompt}'
    action(p, 'close')
    verify_disk(p)
    print('heavy UI setup ok')
    timings = p.evaluate(r'''async()=>{
      const start=performance.now();
      const marks={startup:performance.getEntriesByType('navigation')[0].loadEventEnd};
      const stamp=label=>{marks[label]=performance.now()-last;last=performance.now()};
      let last=start;
      for(let i=0;i<998;i++){
        const b=copy(s.books[1]);
        b.id='qa-'+i;b.name='試験 '+i;b.memo='架空';
        b.body=('遠くの星を見上げた。'.repeat(i===997?10000:500));
        s.books.push(b);
      }
      stamp('fixture');
      await storeState();
      stamp('bulkSave');
      shelf();document.querySelector('#list').getBoundingClientRect();
      stamp('shelfAndLayout');
      document.querySelector('#query').value='ユニークな記録';
      libraryList();document.querySelector('#list').getBoundingClientRect();
      stamp('searchAndLayout');
      if(document.querySelectorAll('#list .entry').length!==1)throw Error('search');
      read('qa-997');
      if(document.querySelector('article').textContent!==s.books.at(-1).body)throw Error('long text');
      document.querySelector('article').getBoundingClientRect();
      stamp('readAndLayout');
      close();
      actions.roll();
      stamp('roll');
      await writeQueue;
      stamp('flush');
      const size=t=>new Blob([JSON.stringify(t)]).size;
      return {marks,characters:s.books.at(-1).body.length,bytes:size(s),
        prompts:size(s.books.map(b=>b.prompt)),usage:(await navigator.storage.estimate()).usage}
    }''')
    print('heavy observations', timings)
    verify_disk(p)
    raw = export(p)
    p.reload()
    ready(p)
    compare(p, raw)
    return raw, p.evaluate('compose(s)')


def compare(p, raw):
    # Compare the whole reserialized backup. Avoid a second large protocol transfer.
    digest = p.evaluate('''async()=>{
        const bytes=new TextEncoder().encode(JSON.stringify({schema:"yume-gacha.starlit",version:s.profileRevision,data:s}));
        const hash=await crypto.subtle.digest("SHA-256",bytes);
        return [...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,'0')).join('')
    }''')
    assert digest == hashlib.sha256(raw).hexdigest()


def run():
    cli = ArgumentParser()
    cli.add_argument('--baseline', action='store_true', help='Reproduce known failures on 4a70efd')
    baseline = cli.parse_args().baseline
    root = Path(__file__).resolve().parent.parent
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=root))
    Thread(target=server.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{server.server_port}/'
    try:
        with sync_playwright() as pw, TemporaryDirectory() as temp:
            def fresh(name):
                ctx = pw.chromium.launch_persistent_context(
                    Path(temp) / name, executable_path=which('chromium'),
                    reduced_motion='reduce', timezone_id='Asia/Tokyo')
                ctx.route('**/*', lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
                return ctx

            with fresh('failure') as ctx:
                fault_injection(opened(ctx, url), baseline)
            with fresh('files') as ctx:
                check_files(opened(ctx, url), baseline)
            with fresh('old') as ctx:
                legacy(opened(ctx, url), url)
            with fresh('conflict') as ctx:
                conflict(opened(ctx, url), ctx, url, baseline)
            with fresh('heavy') as ctx:
                raw, prompt = heavy(opened(ctx, url))
            for profile in ('heavy', 'new'):
                with fresh(profile) as ctx:
                    p = opened(ctx, url)
                    if profile == 'new':
                        restore(p, raw)
                    compare(p, raw)
                    assert prompt == p.evaluate('compose(s)')
                    print(profile, 'roundtrip ok')
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    run()
