"""python checks/qa_profiles.py [--webkit] (Playwright + Chromium or WebKit). Isolated disposable origin."""
import json
import sys
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread
from playwright.sync_api import sync_playwright


class Local(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(page, url):
    page.set_default_timeout(30000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    accept_dialogs = True
    page.on("dialog", lambda dialog: dialog.accept() if accept_dialogs else dialog.dismiss())
    page.goto(url)
    page.wait_for_function("!loading && storageReady")
    js = page.evaluate
    node = page.locator
    # Use the app's character form to create all fictional test characters.
    def act(name, value=None):
        selector = f'[data-act="{name}"]'
        if value is not None:
            selector += f'[data-id="{value}"]'
        node(selector + ':visible').tap()
    def edit(key, value):
        node('#'+key).fill(value)
    def choose(key, value):
        node('#'+key).select_option(value)
    def expand(selector):
        if not node(selector).evaluate("n=>n.open"):
            node(selector+">summary").tap()
    def people():
        act("menu")
        act("settings")
        act("personas")
    def save_common():
        act("profileSave")
        node('[data-act="standard"]').wait_for()
    def save_profile():
        act("savePersona")
        node('[data-act="standard"]').wait_for()
    def pick(name, key):
        act("pick", "character")
        edit("query", name)
        act("setChar", key)
    def prompt():
        act("prompt")
        text = node("#result").input_value()
        act("close")
        return text
    def scope(key, work=""):
        node('#auto').check()
        choose("work", work)
        expand("#conditions details")
        choose("char", key)
    def saved():
        return js("({personas:s.personas, blocks:s.heroBlocks, byWork:s.byWork})")

    act("menu")
    act("manage")
    for name, work in [("薄明甲", "空の旅"), ("薄明乙", "空の旅"), ("薄明丙", "星の旅")]:
        act("editChar", "")
        edit("charName", name)
        edit("charWork", work)
        act("saveChar")
    act("close")
    c, b, a = js("s.cast.slice(0,3).map(c=>c.id)")
    pick("薄明甲", a)
    # C – long single profile, mutation, all characters, whitespace
    people()
    act("standard")
    long_text = "　港の記録。\n\n" + "青い鳥の飛来を観測する。\n"*1500 + "  続き　\n"
    if page.context.browser.browser_type.name == "webkit":
        edit("common", long_text)
    else:
        page.context.grant_permissions(["clipboard-write","clipboard-read"], origin=url)
        page.evaluate("text=>navigator.clipboard.writeText(text)", long_text)
        node("#common").focus()
        page.keyboard.press("Control+a")
        page.keyboard.press("Control+v")
    assert node("#common").input_value() == long_text
    save_common()
    act("close")
    assert js("s.cast.every(c=>profiles(s,{...s.draft,character:c.id}).common===s.heroBlocks[0].body)")
    assert js("s.heroBlocks[0].body") == long_text
    generated = prompt()
    assert long_text.strip() in generated and long_text not in generated
    people()
    act("standard")
    assert node("#common").input_value() == long_text
    edit("common", "旅人の記録")
    save_common()
    act("close")
    pick("薄明乙", b)
    assert "旅人の記録" in prompt()
    print("C", len(long_text), "characters incl. line breaks")
    # D – world conditions and optional work-specific details
    people()
    act("standard")
    edit("common", "30歳。\n慎重。\n銀髪。\n香水は花。")
    act("changeBlock", "split:0")
    edit("heading0", "管理用番号H1")
    expand("#body > details")
    edit("personal", "名は風。空港出身。")
    choose("work", "星の旅")
    edit("personal", "名は光。北の島出身。")
    save_common()
    act("editPersona", "")
    edit("nickname", "検証用D")
    choose("profileMode", "inherit")
    edit("bio", "旅人。\n\n船員。")
    expand("#introBox")
    act("moveIntro")
    assert node("#intro").input_value() == "旅人。"
    act("moveIntro")
    assert node("#bio").input_value() == "旅人。\n\n船員。"
    act("moveIntro")
    node("#includeWork").check()
    node("#auto").check()
    expand("#conditions details")
    choose("personaWorld", "canon")
    expand("#editChanges")
    assert node("#part0").is_hidden()
    node("#showInherited").check()
    expand("#part0")
    choose("action0", "replace")
    edit("changed0", "25歳。")
    expand("#part3")
    choose("action3", "exclude")
    expand("#profilePreview")
    base = "旅人。\n25歳。\n慎重。\n銀髪。\n船員。"
    assert node("#previewText").inner_text() == base + "\n\n名は風。空港出身。"
    save_profile()
    pid = js("s.personas[0].id")
    act("close")
    result = prompt()
    assert base in result and result.index(base) < result.index("名は風。空港出身。")
    assert all(x not in result for x in ["管理用番号H1", "検証用D", "香水は花。", "30歳。"])
    act("save")
    edit("title", "空の旅日記")
    edit("novel", "青い鳥を見た。")
    act("saveBook")
    node("#dialog").wait_for(state="hidden")
    pick("薄明丙", c)
    assert "名は光。北の島出身。" in prompt()
    snap = js("JSON.stringify([s.books,s.history])")
    assert js("s.books[0].prompt") == result and js("s.history[0].profile.common") == base
    people()
    # Control case: only the age is overridden, all other details inherited
    act("editPersona", "")
    edit("nickname", "年齢のみ")
    choose("profileMode", "inherit")
    expand("#editChanges")
    node("#showInherited").check()
    expand("#part0")
    choose("action0", "replace")
    edit("changed0", "22歳。")
    save_profile()
    age = js("s.personas.at(-1).id")
    act("standard")
    for i, value in enumerate(["31歳。", "快活。", "黒髪。", "香水は森。"]):
        edit("common"+(str(i) if i else ""), value)
    act("changeBlock", "up:1")
    act("changeBlock", "add")
    edit("common4", "短い爪。")
    act("changeBlock", "add")
    act("changeBlock", "remove:5")
    save_common()
    updated = "旅人。\n快活。\n25歳。\n黒髪。\n短い爪。\n船員。"
    assert js("profiles(s).common") == updated
    assert js("JSON.stringify([s.books,s.history])") == snap
    act("editPersona", age)
    assert node("#previewText").text_content() == "快活。\n22歳。\n黒髪。\n香水は森。\n短い爪。"
    act("removePersona", age)
    act("editPersona", pid)
    expand("#editChanges")
    assert node("#changes > details:visible").count() == 2
    expand("#part1")
    choose("action1", "")
    expand("#part3")
    choose("action3", "")
    save_profile()
    act("editPersona", pid)
    expand("#editChanges")
    assert node("#changes > details:visible").count() == 0
    assert js("s.personas[0].overrides") == {}
    node("#showInherited").check()
    expand("#part1")
    choose("action1", "replace")
    edit("changed1", "25歳。")
    expand("#part3")
    choose("action3", "exclude")
    save_profile()
    assert js("profiles(s).common") == updated
    act("close")
    act("world")
    alt = js("Object.keys(SEED.worlds).find(k=>k!=='canon')")
    act("setWorld", alt)
    assert "香水は森。" in prompt()
    act("world")
    act("setWorld", "canon")
    assert "香水は森。" not in prompt()
    print("D OK")
    # E – unrelated standalones, one per character
    people()
    for name, person, key in [("北", "山岳の案内人。", a), ("南", "海辺の時計師。", b)]:
        act("editPersona", "")
        edit("nickname", name)
        edit("bio", person)
        scope(key, "空の旅")
        save_profile()
    act("standard")
    act("changeBlock", "add")
    edit("common5", "風を読む。")
    save_common()
    act("close")
    for name, key, expected, absent in [
        ("薄明甲", a, "山岳の案内人。", "海辺の時計師。"),
        ("薄明乙", b, "海辺の時計師。", "山岳の案内人。"),
    ]:
        pick(name, key)
        result = prompt()
        assert expected in result and absent not in result
        assert "風を読む。" not in result and "名は風。" not in result
    people()
    first = js("s.personas[1].id")
    act("editPersona", first)
    act("clonePersona", first)
    assert not node("#auto").is_checked()
    save_profile()
    duplicate = js("s.personas.at(-1).id")
    assert duplicate != first
    act("useDefault", duplicate)
    assert js("s.defaultPersona") == duplicate
    act("editPersona", duplicate)
    act("removePersona", duplicate)
    assert js("s.defaultPersona") == "" and js("s.personas.length") == 3
    print("E OK")
    # Failure of the actual browser save path, via a simulated quota error
    before = saved()
    act("editPersona", first)
    edit("bio", "未保存")
    js("""() => { window.qaOriginal = transactionOnce;
       transactionOnce = () => Promise.reject(new DOMException("test","QuotaExceededError")) }""")
    act("savePersona")
    page.wait_for_function("document.querySelector('#toast').textContent.includes('空き容量')")
    assert node("#bio").input_value() == "未保存" and before == saved()
    js("() => { transactionOnce = window.qaOriginal }")
    accept_dialogs = False
    act("back")
    assert node("#bio").input_value() == "未保存"
    accept_dialogs = True
    act("back")
    assert before == saved()
    act("standard")
    edit("common", "消さないで")
    act("close")
    page.reload()
    page.wait_for_function("!loading && storageReady")
    assert before == saved()
    assert page.evaluate("n=>JSON.stringify([s.books,s.history.slice(-n)])", len(json.loads(snap)[1])) == snap
    print("quota, cancel, snapshots OK")
    # Split from a new inheriting profile, with a second profile holding a long override
    people()
    act("standard")
    edit("common5", "風を読む。鳥を待つ。\n青い帽子")
    save_common()
    act("editPersona", "")
    edit("nickname", "山")
    choose("profileMode", "inherit")
    expand("#editChanges")
    node("#showInherited").check()
    expand("#part5")
    choose("action5", "replace")
    edit("changed5", "風を読む。鳥を待つ。\n白い帽子")
    save_profile()
    mountain = js("s.personas.at(-1).id")
    def contents(key):
        return page.evaluate("id=>resolvePersona(s,s.personas.find(p=>p.id===id),'').common", key)
    changed = contents(mountain)
    linked = contents(pid)
    act("editPersona", mountain)
    expand("#editChanges")
    act("splitPersona", "organize")
    assert node("#previewText").text_content() == changed
    save_profile()
    assert contents(mountain) == changed and contents(pid) == linked
    assert js("Object.values(s.personas.at(-1).overrides)") == [{"action":"replace", "body":"白い帽子"}]
    act("editPersona", pid)
    expand("#editChanges")
    node("#showInherited").check()
    expand("#part5")
    act("splitPersona", "sentences:5")
    expand("#part7")
    expand("#part7 .cut")
    edit("cut7", "青い\n帽子")
    act("splitPersona", "manual:7")
    save_profile()
    assert contents(mountain) == changed and contents(pid) == linked
    assert js("s.profileRevision") == 4
    act("editPersona", "")
    edit("nickname", "写し")
    act("copyCommon")
    copied = node("#bio").input_value()
    assert "名は風。" not in copied
    act("compareCommon")
    assert node("#previewText").text_content() == copied
    save_profile()
    assert js("s.personas.at(-1).mode") == "inherit"
    assert js("Object.keys(s.personas.at(-1).overrides).length") == 0
    print("split, organize, copy and compare OK")
    assert not errors, errors


if __name__ == "__main__":
    use_webkit = "--webkit" in sys.argv
    handler = partial(Local, directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as httpd, sync_playwright() as pw:
        Thread(target=httpd.serve_forever, daemon=True).start()
        browser = pw.webkit.launch(executable_path=os.environ.get("WEBKIT_BIN")) if use_webkit else pw.chromium.launch(executable_path=which("chromium"))
        print(browser.browser_type.name, browser.version)
        check(browser.new_page(viewport={"width":390, "height":844}, is_mobile=True,
                               has_touch=True, reduced_motion="reduce"),
              f"http://127.0.0.1:{httpd.server_port}/")
        browser.close()
        httpd.shutdown()
