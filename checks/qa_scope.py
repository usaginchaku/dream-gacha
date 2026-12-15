"""Browser regressions for automatic profile scope and exact inline matches."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread
from playwright.sync_api import sync_playwright


class SilentHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def verify(page, url):
    page.set_default_timeout(8000)
    page.on("dialog", lambda dialog: dialog.accept())
    page.goto(url)
    page.wait_for_function("!loading && storageReady")
    page.evaluate("""() => {
      s.cast.unshift({name:"甲",id:"a",work:"空の旅",tags:[]},
                     {name:"乙",id:"b",work:"空の旅",tags:[]});
      s.draft.character="b";
      const scope={auto:true,work:"空の旅",series:"",char:"a",world:"",stage:""};
      s.personas=[{...scope,id:"solo",name:"専用",mode:"standalone",body:"甲だけの資料"}];
      s.presets=[{...scope,id:"rules",name:"個別",direction:"甲だけの補足"}];
      render();
    }""")
    def act(action, key=None):
        selector = f'[data-act="{action}"]'
        if key is not None:
            selector += f'[data-id="{key}"]'
        page.locator(selector + ':visible').tap()

    def prompt():
        act("prompt")
        result = page.locator("#result").input_value()
        act("close")
        return result

    assert "甲だけ" not in prompt()
    act("menu")
    act("manage")
    act("editChar", "a")
    page.locator("#charWork").fill("星の旅")
    act("saveChar")
    act("close")
    act("menu")
    act("settings")
    act("personas")
    act("editPersona", "solo")
    page.locator("#nickname").fill("変更したのは名前だけ")
    act("savePersona")
    page.locator('[data-act="standard"]').wait_for()
    act("back")
    act("presets")
    act("editPreset", "rules")
    page.locator("#nickname").fill("補足の表示名だけ変更")
    act("savePreset")
    act("close")
    result = prompt()
    ids = page.evaluate("[s.personas[0].char,s.presets[0].char]")
    print("scope", ids, "unintended output", [x for x in ("甲だけの資料", "甲だけの補足") if x in result])
    # Sentence and manual split create blocks that share a single output line.
    modes = []
    for method in ["sentences", {"cut":"青い\n帽子"}]:
        page.evaluate("""method => {
          const body=method==="sentences"?"魚。鳥。":"青い帽子";
          const pieces=splitBlock({id:"common",title:"",body},method);
          s=withBlocks(s,pieces);
          s.profileRevision=4;
        }""", method)
        act("menu")
        act("settings")
        act("personas")
        act("editPersona", "")
        act("copyCommon")
        original = page.locator("#bio").input_value()
        act("compareCommon")
        modes.append(page.locator("#profileMode").input_value())
        assert page.locator("#previewText").text_content() == original
        act("close")
    print("copied profile modes", modes)
    assert modes == ["inherit","inherit"]
    assert "甲だけ" not in result and ids == ["a","a"]


if __name__ == "__main__":
    handler = partial(SilentHandler, directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which("chromium"))
        verify(browser.new_page(viewport={"width":390, "height":844}, is_mobile=True,
                                has_touch=True, reduced_motion="reduce"),
               f"http://127.0.0.1:{server.server_port}/")
        browser.close()
        server.shutdown()
