"""Fresh, localhost-only Playwright checks. python checks/qa_ui.py chromium webkit --screens /tmp/yume"""
import argparse
import json
import os
import shutil
import statistics
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SIZES = [(320, 568), (375, 667), (390, 844), (393, 852), (430, 932), (768, 1024), (1440, 900)]
NAME = '星見坂レイ・ミッドナイト・アスター（時計塔の管理人）'
WORK = '星図のない街で夜明けの時計を巻き戻すまでの七日間'
SAMPLE = '夜の図書館\n「一緒に帰ろう」\n星のページを閉じた。'


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def fresh(browser, url, width=390, height=844):
    touch = width < 1000
    context = browser.new_context(viewport=dict(width=width, height=height), is_mobile=touch,
                                  has_touch=touch, locale='ja-JP', timezone_id='Asia/Tokyo')
    page = context.new_page()
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    context.route('**/*', lambda r: r.continue_() if r.request.url.startswith(url)
                  else (errors.append(r.request.url), r.abort()))
    page.add_init_script("""window.qaTimes = [];
        document.addEventListener('click', e=>{
          const action = e.target.closest('button')?.dataset.act;
          if(!action) return;
          const t = performance.now();
          requestAnimationFrame(()=>requestAnimationFrame(()=>qaTimes.push([action,performance.now()-t])));
        }, true);""")
    page.goto(url)
    page.wait_for_selector('#rows strong')
    page.evaluate('document.fonts.ready')
    assert page.locator('main').get_attribute('inert') is None
    assert '一時モード' not in page.locator('#toast').text_content()
    return page, errors


def act(page, action, key=None):
    child = '#dialog ' if page.locator('#dialog').is_visible() else 'main '
    button = page.locator(child + f'[data-act="{action}"]' + (f'[data-id="{key}"]' if key else '')).first
    if page.viewport_size['width'] < 1000:
        button.tap()
    else:
        button.click()


def save_screen(page, path, engine, name):
    if path and page.viewport_size['width'] in (320, 390, 768, 1440):
        page.wait_for_timeout(300)
        page.screenshot(path=path / f"{engine}-{page.viewport_size['width']}-{name}.png")


def geometry(browser, url, width, height, screens, engine):
    page, errors = fresh(browser, url, width, height)
    result = dict(width=width, height=height)
    result['initial'] = page.evaluate("""() => {
        const buttons=[...document.querySelectorAll('main button')];
        const boxes=buttons.map(b=>b.getBoundingClientRect());
        return {
          ready:performance.getEntriesByType('navigation')[0].loadEventEnd,
          viewport:[innerWidth,innerHeight], docWidth:document.documentElement.scrollWidth,
          tiny:buttons.filter((b,i)=>boxes[i].width<43.99 || boxes[i].height<43.99).map(b=>b.dataset.act),
          offscreen:buttons.filter((b,i)=>boxes[i].left<0||boxes[i].right>innerWidth||boxes[i].bottom>innerHeight).map(b=>b.dataset.act),
          min:[Math.min(...boxes.map(b=>b.width)),Math.min(...boxes.map(b=>b.height))],
          blank:innerHeight-document.querySelector('.bottom').getBoundingClientRect().bottom,
          scroll:document.querySelector('#rows').scrollHeight-document.querySelector('#rows').clientHeight,
          sizes:['.condition','.value small','.value strong'].map(q=>getComputedStyle(document.querySelector(q)).fontSize)
        }
    }""")
    save_screen(page, screens, engine, 'home')

    def measure(name):
        result[name] = page.evaluate("""() => {
          const b=document.querySelector('#body'), d=document.querySelector('#dialog');
          const rect=d.getBoundingClientRect(), foot=document.querySelector('#actions').getBoundingClientRect();
          return {width:b.clientWidth, height:b.clientHeight, content:b.scrollHeight,
            overflow:Math.max(b.scrollWidth-b.clientWidth,d.scrollWidth-d.clientWidth,rect.right-innerWidth),
            bottom:Math.round(innerHeight-rect.bottom), footHeight:foot.height,
            tiny:[...d.querySelectorAll('button')].filter(x=>x.offsetHeight && x.offsetHeight<44).length,
            smallText:[...d.querySelectorAll('input:not([type=checkbox]),textarea,select')]
                .some(x=>x.offsetHeight && parseFloat(getComputedStyle(x).fontSize)<16)
          }
        }""")

    for modal in ['menu', 'filters', 'world', 'three', 'prompt', 'save']:
        act(page, modal)
        measure(modal)
        if modal in ['menu', 'prompt']:
            save_screen(page, screens, engine, modal)
        act(page, 'close')
    for field in ['character', 'relationship', 'situation', 'mood', 'extra']:
        act(page, 'pick', field)
        if field == 'relationship':
            page.locator('#bondEditor summary').first.click()
        measure(field)
        act(page, 'close')
    act(page, 'menu')
    act(page, 'settings')
    measure('settings')
    for route in ['writing', 'backup', 'pools', 'stages']:
        act(page, route)
        measure(route)
        act(page, 'back')
    act(page, 'presets')
    act(page, 'editPreset')
    measure('newPreset')
    act(page, 'back')
    act(page, 'back')
    act(page, 'personas')
    act(page, 'standard')
    measure('common')
    page.fill('#common', '\n'.join(f'項目{i+1}。架空の設定です。' for i in range(20)))
    act(page, 'changeBlock', 'split:0')
    measure('common20')
    act(page, 'profileSave')
    page.wait_for_selector('[data-act=editPersona]')
    act(page, 'editPersona')
    page.fill('#nickname', '時計塔の世界線')
    page.select_option('#profileMode', 'inherit')
    page.locator('#changeSummary').click()
    measure('changes0')
    page.check('#showInherited')
    measure('changes20')
    page.locator('#part19 > summary').click()
    page.select_option('#action19', 'exclude')
    act(page, 'savePersona')
    page.wait_for_selector('#body [data-act=editPersona]')
    act(page, 'editPersona')
    page.locator('#changeSummary').click()
    measure('changes1')
    assert page.locator('#changes .box:visible').count() == 1
    save_screen(page, screens, engine, 'changes1')
    act(page, 'close')
    act(page, 'menu')
    act(page, 'manage')
    act(page, 'editChar')
    page.fill('#charName', NAME)
    page.fill('#charWork', WORK)
    page.fill('#charSeries', '時計塔の外伝・星図の手稿から')
    act(page, 'saveChar')
    act(page, 'close')
    act(page, 'pick', 'character')
    page.fill('#query', '星見坂')
    act(page, 'setChar')
    assert page.locator('.value strong').text_content() == NAME
    result['long'] = page.evaluate("""() => {
       const b=document.querySelector('#rows'), name=b.querySelector('strong'), work=b.querySelector('small');
       return [b.scrollHeight-b.clientHeight,name.scrollWidth-name.clientWidth,
         work.scrollWidth-work.clientWidth, name.offsetHeight,work.offsetHeight]
    }""")
    save_screen(page, screens, engine, 'long')
    act(page, 'prompt')
    assert NAME in page.locator('#result').input_value() and WORK in page.locator('#result').input_value()
    measure('promptLong')
    act(page, 'save')
    page.fill('#novel', SAMPLE)
    act(page, 'saveBook')
    page.wait_for_selector('#dialog', state='hidden')
    act(page, 'menu')
    act(page, 'shelf')
    measure('shelf')
    act(page, 'read')
    measure('read')
    assert not errors, errors
    page.context.close()
    assert not result['initial']['offscreen'] and result['initial']['docWidth'] == width
    assert result['long'][1:3] == [0, 0]
    for key, data in result.items():
        if isinstance(data, dict) and 'overflow' in data:
            assert data['overflow'] <= 1 and data['bottom'] >= 0 and not data['smallText'], (key, data)
    return result


def scenarios(browser, url, engine):
    page, errors = fresh(browser, url)
    if engine == 'chromium':
        page.context.grant_permissions(['clipboard-read', 'clipboard-write'])
    act(page, 'roll')
    condition = page.locator('[data-act=pick][data-id=mood]').get_attribute('aria-label')
    act(page, 'lock', 'mood')
    act(page, 'roll')
    assert condition == page.locator('[data-act=pick][data-id=mood]').get_attribute('aria-label')
    act(page, 'copy')
    page.wait_for_selector('button.copied')
    if engine == 'chromium':
        copied = page.evaluate('navigator.clipboard.readText()')
        assert len(copied) > 1000
    act(page, 'save')
    if engine == 'chromium':
        page.evaluate('t=>navigator.clipboard.writeText(t)', SAMPLE)
        page.locator('#novel').press('Control+v')
    else:
        page.fill('#novel', SAMPLE)
    assert page.locator('#novel').input_value() == SAMPLE
    act(page, 'split')
    act(page, 'saveBook')
    page.wait_for_selector('.options .saved')
    page.reload()
    page.wait_for_selector('.options .saved')
    act(page, 'menu')
    act(page, 'shelf')
    act(page, 'read')
    assert page.locator('.reader').text_content() == SAMPLE.split('\n', 1)[1]
    if engine == 'chromium':
        assert page.locator('#saved').input_value() == copied
    act(page, 'close')
    act(page, 'extra')
    page.set_viewport_size({'width': 390, 'height': 385})
    page.fill('#free', '夜明けまでの物語。' * 1000)
    dismissed = []
    def decline(dialog):
        dismissed.append(dialog.message)
        dialog.dismiss()
    page.on('dialog', decline)
    act(page, 'close')
    assert len(dismissed) == 1 and page.locator('#free').input_value().endswith('物語。')
    act(page, 'extraSave')
    act(page, 'prompt')
    assert '夜明けまでの物語。' * 1000 in page.locator('#result').input_value()
    act(page, 'close')
    assert not errors, errors
    page.context.close()

    page, errors = fresh(browser, url)
    act(page, 'menu')
    act(page, 'manage')
    act(page, 'editChar')
    page.fill('#charName', '星見坂レイ')
    page.fill('#charWork', '時計塔の街')
    act(page, 'saveChar')
    act(page, 'close')
    act(page, 'filters')
    page.select_option('#work', '時計塔の街')
    assert '1人' in page.locator('#count').text_content()
    act(page, 'setFilters')
    act(page, 'roll')
    assert page.locator('.value strong').text_content() == '星見坂レイ'
    act(page, 'pick', 'character')
    page.fill('#query', '星見坂')
    act(page, 'setChar')
    act(page, 'pick', 'mood')
    rest = page.locator('[data-act=rest]').first.get_attribute('data-id')
    act(page, 'rest')
    act(page, 'close')
    act(page, 'pick', 'relationship')
    page.locator('#bondEditor summary').first.tap()
    act(page, 'clearBond')
    page.select_option('#bond-love', '両片想い')
    act(page, 'pinBond', 'love')
    act(page, 'setValue')
    for i in range(10):
        act(page, 'roll')
        assert '両片想い' in page.locator('[data-act=pick][data-id=relationship]').get_attribute('aria-label')
        assert page.locator('.value strong').text_content() == '星見坂レイ'
        assert rest != page.locator('[data-act=pick][data-id=mood] .condition').text_content()
    assert page.locator('[data-act=reroll][data-id=character]').is_disabled()
    act(page, 'pick', 'mood')
    assert page.locator('[data-act=rest]').first.get_attribute('aria-label') == '抽選に戻す'
    act(page, 'close')
    act(page, 'pick', 'situation')
    page.fill('#text', '未保存の自由入力サンプル')
    dialogs = []
    def accept(dialog):
        dialogs.append(dialog.message)
        dialog.accept()
    page.on('dialog', accept)
    act(page, 'close')
    act(page, 'pick', 'situation')
    text_survived = page.locator('#text').input_value() == '未保存の自由入力サンプル'
    assert not errors, errors
    page.context.close()
    return dict(A='ok', B='ok', unsavedRetained=text_survived, prompts=dialogs)


def check_dismiss(browser, url):
    """Regression UX-01. Run on the branch that protects pending condition edits."""
    page, errors = fresh(browser, url)
    dialogs = []
    def decide(dialog):
        dialogs.append(dialog.message)
        if len(dialogs) == 1:
            dialog.dismiss()
        else:
            dialog.accept()
    page.on('dialog', decide)
    act(page, 'pick', 'situation')
    original = page.locator('#text').input_value()
    page.fill('#text', '時計塔の鐘が鳴り止んだ。')
    act(page, 'close')
    assert len(dialogs) == 1, '未反映の自由文を確認なく破棄'
    assert page.locator('#text').input_value() == '時計塔の鐘が鳴り止んだ。'
    page.keyboard.press('Escape')
    page.wait_for_selector('#dialog', state='hidden')
    assert len(dialogs) == 2
    act(page, 'pick', 'situation')
    assert page.locator('#text').input_value() == original
    page.check('#fixed')
    act(page, 'close')
    assert len(dialogs) == 3
    act(page, 'pick', 'situation')
    assert not page.is_checked('#fixed')
    page.fill('#text', '時計塔の鐘が鳴り止んだ。')
    act(page, 'setValue')
    act(page, 'pick', 'situation')
    assert page.locator('#text').input_value() == '時計塔の鐘が鳴り止んだ。'
    act(page, 'close')
    assert len(dialogs) == 3, '反映または無変更での不要な確認'
    assert not errors, errors
    page.context.close()


def edges(browser, url, screens, engine):
    page, errors = fresh(browser, url)
    result = {}
    # Entry from another page of the same test server, never from a user's tab.
    page.goto(url + 'site.webmanifest')
    page.goto(url)
    page.wait_for_selector('#rows strong')
    act(page, 'extra')
    page.fill('#free', '確認用の未反映の文章')
    page.go_back()
    result['navigated'] = page.url.endswith('site.webmanifest')
    if result['navigated']:
        page.go_forward()
        page.wait_for_selector('#rows strong')
    result['browserBackRetained'] = page.locator('#free:visible').count() == 1 and (
        page.locator('#free').input_value() == '確認用の未反映の文章')
    page.reload()
    page.wait_for_selector('#rows strong')
    for i in range(2):
        act(page, 'save')
        page.fill('#title', f'時計塔の小説{i}')
        page.fill('#novel', SAMPLE)
        act(page, 'saveBook')
        page.wait_for_selector('#dialog', state='hidden')
    act(page, 'menu')
    act(page, 'shelf')
    act(page, 'bookTab', 'story')
    page.fill('#query', '小説1')
    assert page.locator('[data-act=read]').count() == 1
    act(page, 'read')
    act(page, 'back')
    result['queryAfterBack'] = page.locator('#query').input_value()
    result['foundAfterBack'] = page.locator('[data-act=read]').count()
    result['tabAfterBack'] = page.locator('#tabs .on').text_content()
    act(page, 'close')
    for k in ('character', 'relationship', 'situation', 'mood', 'extra'):
        act(page, 'lock', k)
    assert page.locator('[data-act=roll]').is_disabled() and page.locator('[data-act=three]').is_disabled()
    act(page, 'lock', 'mood')
    assert page.locator('[data-act=roll]').is_enabled() and page.locator('[data-act=three]').is_enabled()
    # Both clipboard API and legacy command unavailable. Ensure fallback selects all.
    page.evaluate("""() => {
        Object.defineProperty(navigator, 'clipboard', {value:undefined});
        document.execCommand=()=>false;
    }""")
    act(page, 'prompt')
    value = page.locator('#result').input_value() + '\n一行だけ追加した指示'
    page.fill('#result', value)
    act(page, 'copy')
    assert page.locator('#manual').input_value() == value
    result['selection'] = page.locator('#manual').evaluate(
        '(e)=>e.selectionStart===0&&e.selectionEnd===e.value.length')
    assert result['selection']
    act(page, 'close')
    # CSS font stress only. This is not Safari zoom or Dynamic Type.
    for scale in (125, 200):
        page.evaluate("size=>document.documentElement.style.fontSize=size+'%'", scale)
        page.wait_for_timeout(150)
        result[str(scale)] = page.evaluate("""() => ({
           doc:document.documentElement.scrollWidth,
           clipped:[...document.querySelectorAll('main button')].filter(x=>x.getBoundingClientRect().right>innerWidth)
                .map(x=>x.dataset.act)})""")
        save_screen(page, screens, engine, str(scale))
    assert not errors, errors
    page.context.close()
    return result


def perf(browser, url):
    page, errors = fresh(browser, url)
    for _ in range(10):
        act(page, 'roll')
        act(page, 'menu')
        act(page, 'settings')
        act(page, 'close')
        act(page, 'pick', 'situation')
        act(page, 'close')
    page.wait_for_timeout(300)
    times = page.evaluate('qaTimes')
    assert not errors, errors
    page.context.close()
    def stats(v):
        return [len(v), round(statistics.median(v)), round(max(v))]
    return {key:stats([ms for action,ms in times if action==key]) for key in ['roll','menu','settings','pick']}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('engines', nargs='+', choices=['chromium','webkit'])
    parser.add_argument('--screens', type=Path)
    parser.add_argument('--only', choices=['geometry','scenarios','perf','edges','dismiss'])
    args = parser.parse_args()
    if args.screens:
        args.screens.mkdir(parents=True,exist_ok=True)
    with ThreadingHTTPServer(('127.0.0.1', 0),partial(Quiet,directory=ROOT)) as server, sync_playwright() as p:
        Thread(target=server.serve_forever,daemon=True).start()
        url=f'http://127.0.0.1:{server.server_port}/'
        for engine in args.engines:
            kwargs = dict(executable_path=shutil.which('chromium')) if engine=='chromium' else dict(executable_path=os.environ.get('WEBKIT_PATH'))
            browser=getattr(p,engine).launch(**kwargs)
            print(json.dumps(dict(engine=engine,version=browser.version)),flush=True)
            if args.only in [None, 'scenarios']:
                print(json.dumps(scenarios(browser,url,engine)),flush=True)
            if args.only in [None, 'geometry']:
                for w,h in SIZES:
                    print(json.dumps(geometry(browser,url,w,h,args.screens,engine)),flush=True)
            if args.only in [None, 'perf']:
                print(json.dumps(perf(browser,url)),flush=True)
            if args.only in [None, 'edges']:
                print(json.dumps(edges(browser,url,args.screens,engine),ensure_ascii=False),flush=True)
            if args.only == 'dismiss':
                check_dismiss(browser,url)
                print('UX-01 passed')
            browser.close()
        server.shutdown()
