"""Isolated browser journey. Usage: python checks/qa_content.py [--read] [--baseline]
Uses Python Playwright and Chromium, no live origin or existing browser profile.
--read prints the generated samples for editorial review. --baseline verifies
the two known failures on 4a70efd. The default requires both fixes.
"""
import re
import shutil
import sys
import time
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "https://content.example.invalid"


def check(browser):
    baseline = "--baseline" in sys.argv
    ctx = browser.new_context(
        viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True,
        locale="ja-JP", permissions=["clipboard-read", "clipboard-write"]
    )
    page = ctx.new_page()
    page.set_default_timeout(10000)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("dialog", lambda dlg: dlg.accept())

    def local(route):
        url = route.request.url
        file = ROOT / urlparse(url).path.lstrip("/")
        if url.startswith(ORIGIN + "/") and file.resolve().is_relative_to(ROOT) and file.is_file():
            return route.fulfill(path=file)
        errors.append("Unexpected URL " + url)
        route.abort()

    ctx.route("**/*", local)
    page.goto(ORIGIN + "/index.html")
    page.wait_for_function("!loading && storageReady")
    el, js = page.locator, page.evaluate

    def tap(*actions):
        for key in actions:
            name, sep, value = key.partition(":")
            selector = f'[data-act="{name}"]'
            if sep:
                selector += f'[data-id="{value}"]'
            if name == "charTab":
                selector = "#tabs " + selector
            parent = "dialog" if el("dialog").is_visible() else "main"
            el(parent + " " + selector).tap()

    def set_values(**inputs):
        for key, value in inputs.items():
            field = el("#" + key)
            if isinstance(value, bool):
                field.set_checked(value)
            elif field.evaluate("e => e.tagName") == "SELECT":
                field.select_option(value)
            else:
                field.fill(value)

    def close():
        el("#close").tap()

    def prompt():
        tap("prompt")
        value = el("#result").input_value()
        close()
        return value

    def read_sample(name, text):
        print(name, len(text))
        if "--read" in sys.argv:
            print(text)

    def card(name):
        tap("editChar:")
        set_values(charName=name, charWork="星待ち港", charSeries="青の章",
                   charHeight="171.5", charTags="案内人、観測,案内人，船員")
        tap("saveChar")
        return js("s.cast[0].id")

    assert js("[s.cast.length, s.cast.filter(c=>!c.archived).length, works().length]") == [1290, 264, 22]
    tap("menu", "manage", "more")
    assert el('#list [data-act="editChar"]').count() == 120
    first, second = card("ハル"), card("ミナ")
    assert js("s.cast[0].tags") == ["案内人", "観測", "船員"]
    set_values(query="はる 観測", work="星待ち港")
    expect(el("#count")).to_have_text("1人")
    tap("fav:" + first)
    set_values(query="観測")
    expect(el("#count")).to_have_text("2人")
    tap("bulk", "batch:fav")
    assert js("s.cast.slice(0,2).map(c=>c.archived)") == [True, False]
    tap("charTab:rest", "bulk", "batch:all", "charTab:active", "bulk", "batch:rest")
    assert js("s.cast.slice(0,2).every(c=>c.archived)")
    tap("charTab:rest", "bulk", "batch:all", "charTab:active", "editChar:" + first)
    set_values(charHeight="-2")
    tap("saveChar")
    expect(el("#toast")).to_contain_text("正の数")
    set_values(charHeight="0")
    tap("saveChar")
    # Explicit zero must be rejected. Clearing the field is a separate action.
    if baseline:
        assert js("s.cast[1].heightCm") is None
        print("C-B01 reproduced: zero cleared the height")
        tap("editChar:" + first)
    else:
        expect(el("#charHeight")).to_have_value("0")
        expect(el("#toast")).to_contain_text("正の数")
        assert js("s.cast[1].heightCm") == 171.5
    set_values(charHeight="171.5")
    tap("saveChar")
    close()
    tap("filters")
    set_values(work="星待ち港", series="青の章", tag="船員", min="171", max="172", fav=True)
    expect(el("#count")).to_contain_text("1人")
    tap("setFilters", "roll")
    assert js("s.draft.character") == first
    tap("filters", "resetFilters", "pick:character")
    set_values(query="ハル 星待ち港")
    tap("setChar:" + first)
    for key, text in dict(relationship="幼なじみ", situation="港で一緒に夕立をやり過ごす",
                          mood="じれったい", extra="").items():
        tap("pick:" + key)
        set_values(text=text)
        tap("setValue:" + key)
    plain = prompt()
    read_sample("plain", plain)
    assert "171.5cm" in plain and "【追加条件】" not in plain
    assert re.findall(r"^## (\d)\.", plain, flags=re.M) == list("123456789")
    assert plain.index("## 8.") < plain.index("【キャラ】") < plain.index("## 9.")

    tap("menu", "settings", "stages")
    set_values(stage="", title="海辺", mode="modern", stageText="架空の港町。")
    tap("saveStage")
    stage = js("s.stages.at(-1).id")
    close()
    tap("world")
    set_values(stage=stage)
    tap("setStage", "menu", "settings", "stages")
    set_values(stage=stage, title="港町", mode="unrestricted", stageText="海辺の小さな宿。時計は一つだけ。")
    tap("saveStage")
    close()
    assert js("s.world") == "unrestricted"
    tap("menu", "notes", "editNote")
    tap("insertCard")
    assert "基本情報" in el("#memo").input_value()
    set_values(title="呼び方", memo="夢主を船長と呼ぶ。", scope=stage)
    tap("saveNote")
    note = js("s.notes[0].id")
    tap("editNote:" + note)
    set_values(memo="夢主を船長さんと呼ぶ。")
    tap("saveNote")
    close()
    assert "船長さん" in prompt()
    tap("menu", "notes", "noteToggle:" + note)
    close()
    assert "船長さん" not in prompt()
    tap("menu", "notes", "noteToggle:" + note)
    close()
    orig = js("s.draft")
    for mode, label in zip(["canon", "school", "modern", "unrestricted"],
                           ["原作準拠", "学園パロ", "現代パロ", "制限なし"]):
        tap("world", "setWorld:" + mode)
        text = prompt()
        assert label in text and "船長さん" not in text and js("s.draft") == orig
    tap("world")
    set_values(stage=stage)
    tap("setStage", "menu", "settings", "writing")
    original = el("#base").input_value()
    tap("oldBase", "saveWriting", "writing")
    assert "Ver.0.2.2" in el("#base").input_value()
    set_values(base="架空の固定文")
    tap("saveWriting")
    close()
    assert prompt().startswith("架空の固定文\n\n【キャラ】")
    tap("menu", "settings", "writing")
    set_values(version="1")
    assert el("#base").input_value() == original
    tap("oldBase", "defaultBase")
    assert el("#base").input_value() == original
    set_values(age="全員成人AU", size="カスタム", voice="会話中心", pov="キャラクター視点・一人称",
               style="文体見本　波の音ばかりがする。", avoid="船酔い")
    tap("saveWriting")
    expect(el("#toast")).to_contain_text("カスタム")
    set_values(sizeText="約850字")
    tap("saveWriting", "personas", "editPersona:")
    set_values(nickname="管理名あお", bio="空模様を読むのが得意な成人。")
    tap("savePersona")
    expect(el("#modalTitle")).to_have_text("夢主設定")
    persona = js("s.personas[0].id")
    tap("back", "presets", "editPreset:")
    set_values(nickname="管理名海", voice="映画的", persona=persona)
    el("details").filter(has_text="執筆の補足・避けたい要素").locator("summary").tap()
    set_values(direction="鐘の音で始める。", exclude="落雷")
    tap("savePreset")
    auto = js("s.presets[0].id")
    tap("editPreset:" + auto, "clonePreset")
    set_values(nickname="管理名夜", auto=False, voice="文学的", replaceStyle=True,
               style="", persona="", direction="", exclude="")
    tap("savePreset")
    manual = js("s.presets[1].id")
    tap("editPreset:" + manual)
    set_values(voice="文学的（現代語）")
    tap("savePreset")
    close()
    assert "【文体・映画的】" in prompt()
    tap("menu", "oncePreset", "choosePreset:" + manual, "extra")
    set_values(sub="夕立のあと、二人で星を探す。", free="最後に月の色を描いてほしい。")
    tap("extraSave")
    asserts = ["【年齢・全員成人AU】", "【文体・文学的（現代語）】", "約850字", "【視点・キャラクター視点・一人称】",
               "【舞台・港町】", "港で一緒に夕立", "二人で星を探す", "空模様を読む", "船長さん",
               "鐘の音で始める", "月の色を描いて", "船酔い", "落雷", "## 9."]
    rich = prompt()
    read_sample("rich", rich)
    assert all(rich.count(x) == 1 for x in asserts)
    assert [rich.index(x) for x in asserts] == sorted(rich.index(x) for x in asserts)
    assert all(x not in rich for x in ["波の音ばかりがする", "管理名", "【文体・映画的】", "undefined", "{{"])
    tails = {"generic": "", "claude": "解説を添えずに仕上げてください。",
             "gemini": "結末まで完成稿を書いてください。", "muse": "指定された語り口で完成稿を返してください。",
             "chatgpt": "確認の過程は出力せず、完成稿を提示してください。"}
    tap("prompt")
    for ai, tail in tails.items():
        set_values(model=ai)
        for wrap in [True, False]:
            set_values(wrap=wrap)
            t = el("#result").input_value()
            assert t.endswith(tail) and t.count("【キャラ】") == 1
            assert t.count("一つのコードブロック") == int(wrap)
            assert ("コードブロックは使わない" in t) != wrap
            assert sum(other in t for other in tails.values() if other) == int(ai != "generic")
    tap("toCondition")
    assert js("document.querySelector('#result').selectionStart") == t.index("【キャラ】")
    edited = t + "\n一度きりの追記。"
    set_values(result=edited)
    tap("copy")
    assert js("navigator.clipboard.readText()") == edited
    tap("save", "saveBook")
    expect(el("dialog")).not_to_be_visible()
    idea = js("s.books[0].id")
    tap("save")
    set_values(novel="```text\n# 月の時計\n\n鐘が鳴る。\n  波が返る。\n```", memo="青い灯", liked=True)
    tap("split", "saveBook")
    expect(el("dialog")).not_to_be_visible()
    book = js("s.books[0].id")
    assert book != idea and js("s.books.every(b => b.prompt===s.books[0].prompt)")
    tap("menu", "shelf")
    for tab, q, bid in [("idea", "", idea), ("story", "ハル 月の時計", book), ("fav", "波が 青い灯", book)]:
        set_values(query=q)
        tap("bookTab:" + tab)
        expect(el('#list [data-act="read"]')).to_have_count(1)
        assert el('#list [data-act="read"]').get_attribute("data-id") == bid
    tap("read:" + book)
    expect(el("#body h3")).to_have_text("月の時計")
    assert el("article").text_content() == "鐘が鳴る。\n  波が返る。"
    snap = js("s.books[0].snap")
    tap("save:" + book)
    set_values(memo="緑の灯", novel="鐘が鳴り、波が返る。")
    tap("saveBook")
    expect(el("article")).to_have_text("鐘が鳴り、波が返る。")
    with page.expect_download() as event:
        tap("exportBook:" + book)
    assert event.value.suggested_filename == "yume-" + book + ".txt"
    assert event.value.path().read_text(encoding="utf-8") == "月の時計\n\n鐘が鳴り、波が返る。\n\n緑の灯\n\n" + edited
    close()
    tap("prompt", "rebuild")
    assert el("#result").input_value() == t
    close()
    tap("menu", "settings", "presets", "editPreset:" + manual, "removePreset")
    close()
    assert "波の音ばかりがする" in prompt() and "【文体・映画的】" in prompt()
    tap("menu", "notes", "editNote:" + note, "deleteNote")
    close()
    tap("menu", "shelf", "read:" + book, "copyBook:" + book)
    assert js("navigator.clipboard.readText()") == edited
    tap("useBook:" + book)
    restored = prompt()
    assert "船長さん" not in restored and "一度きり" not in restored
    assert js("s.books[0].body") == "鐘が鳴り、波が返る。"
    assert "【文体・文学的（現代語）】" in restored
    assert snap == js("s.books[0].snap") and js("s.books[0].prompt") == edited
    tap("menu", "shelf", "read:" + idea, "deleteBook:" + idea)
    expect(el("#modalTitle")).to_have_text("本棚")
    close()
    assert js("s.books.length") == 1
    tap("extra")
    long = "砂浜には船の模型。\n" * 10000 + "最終行"
    js("t => navigator.clipboard.writeText(t)", long)
    el("#free").focus()
    page.keyboard.press("Control+a")
    before = time.monotonic()
    page.keyboard.press("Control+v")
    page.wait_for_function("n => document.querySelector('#free').value.length === n", arg=len(long), timeout=30000)
    print("paste sec", round(time.monotonic() - before, 2))
    tap("extraSave")
    big = prompt()
    print("Long prompt", len(big))
    assert big.count(long) == 1
    tap("copy")
    assert js("navigator.clipboard.readText()") == big
    tap("extra", "clearExtra", "extraSave")
    assert "最終行" not in prompt()
    tap("menu", "manage")
    set_values(query="ハル 星待ち港")
    tap("editChar:" + first)
    set_values(charWork="雲待ち丘", charSeries="終章", charHeight="")
    tap("saveChar")
    close()
    now = prompt()
    assert not js("s.draft.recipe || s.draft.personal || s.draft.preset")
    assert "雲待ち丘" in now and all(x not in now for x in ["空模様を読む", "【身長】", "星待ち港"])
    assert js("s.books[0].snap") == snap
    # Probe whether restoring history may resurrect an old manual edit.
    tap("prompt")
    set_values(result="別の完成文")
    close()
    tap("pick:mood")
    set_values(text="雨の気配")
    tap("setValue:mood")
    assert "雨の気配" in prompt()
    tap("history", "useChoice:0")
    print("history returning old edit", prompt() == "別の完成文")
    tap("prompt", "rebuild")
    close()
    # A preset tied to one character should never spill over to another.
    tap("menu", "manage")
    set_values(query="ミナ 星待ち港")
    tap("editChar:" + second)
    set_values(charWork="雲待ち丘", charSeries="終章")
    tap("saveChar")
    close()
    tap("menu", "settings", "presets", "editPreset:")
    el("details").filter(has_text="キャラ・世界観・舞台で絞る").locator("summary").tap()
    set_values(nickname="キャラ条件のみ", char=first, voice="心理描写重視")
    tap("savePreset")
    pid = js("s.presets.at(-1).id")
    close()
    assert "【文体・心理描写重視】" in prompt()
    tap("menu", "manage")
    set_values(query="ハル 雲待ち丘")
    tap("editChar:" + first)
    set_values(charWork="新しい港")
    tap("saveChar")
    close()
    assert "【文体・心理描写重視】" not in prompt()
    tap("menu", "settings", "presets", "editPreset:" + pid)
    set_values(nickname="変更したのは名前だけ")
    tap("savePreset")
    close()
    tap("pick:character")
    set_values(query="ミナ 雲待ち丘")
    tap("setChar:" + second)
    if baseline:
        assert "【文体・心理描写重視】" in prompt()
        assert js("s.presets.at(-1).char") == ""
        print("PROF-01 reproduced: preset applies to the wrong character")
    else:
        assert "【文体・心理描写重視】" not in prompt()
        assert js("s.presets.at(-1).char") == first
    # Simulate unavailable clipboard APIs in this disposable context only.
    fallback = prompt()
    js("""() => {
        navigator.clipboard.writeText = () => Promise.reject(new DOMException("denied","NotAllowedError"));
        document.execCommand = () => false;
    }""")
    tap("copy")
    expect(el("#modalTitle")).to_have_text("手動でコピー")
    assert el("#manual").input_value() == fallback
    assert el("#manual").evaluate("e => e.selectionStart === 0 && e.selectionEnd === e.value.length")
    close()
    tap("prompt")
    set_values(result="   ")
    tap("copy")
    expect(el("#toast")).to_contain_text("コピーする文章がありません")
    assert not errors, errors
    ctx.close()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        engine = playwright.chromium.launch(executable_path=shutil.which("chromium"))
        try:
            print(engine.version)
            check(engine)
            print("Content journey complete")
        finally:
            engine.close()
