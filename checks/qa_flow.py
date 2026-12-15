"""Playwright against a disposable loopback origin. Add --help-page on the docs branch."""
from argparse import ArgumentParser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from os import getenv
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def flow(browser, url, help_page):
    ctx = browser.new_context(viewport={"width": 375, "height": 667},
                              has_touch=True, is_mobile=True, reduced_motion="reduce")
    external, errors = [], []
    ctx.on("page", lambda tab: tab.on("pageerror", lambda exc: errors.append(str(exc))))

    def handle(route):
        if route.request.url.startswith(url):
            return route.continue_()
        external.append(route.request.url)
        route.abort()

    ctx.route("**/*", handle)
    p = ctx.new_page()
    p.set_default_timeout(6000)
    p.add_init_script("""let seedQA=48;
        Math.random=()=>((seedQA=(Math.imul(seedQA,1664525)+1013904223)>>>0)/4294967296)""")
    p.goto(url)
    p.wait_for_function("!loading && storageReady")
    js = p.evaluate

    def tap(*steps):
        for spec in steps:
            name, _, key = spec.partition(":")
            selector = f'[data-act="{name}"]' + (f'[data-id="{key}"]' if key else '')
            p.locator(("#dialog " if js("dlg.open") else "main ") + selector + ":visible").first.tap()

    if help_page:
        tap("menu")
        with ctx.expect_page() as opened:
            p.locator('a[href="help.html"]').tap()
        h = opened.value
        h.wait_for_selector("#toc")
        assert h.evaluate("!window.opener")
        assert h.evaluate("""[...document.links].filter(a=>a.hash)
                            .every(a=>document.getElementById(a.hash.slice(1)))""")
        assert h.evaluate("document.documentElement.scrollWidth<=innerWidth")
        h.close()
        assert js("dlg.open")
        tap("close")
        print("guide accessible")
    tap("three", "three")
    assert p.locator('[data-act="useChoice"]').count() == 3
    selected = js("context.list[1].draft")
    tap("useChoice:1")
    assert selected == js("s.draft") and js("s.history.length") == 1
    tap("reroll:mood")
    assert js("s.draft.mood") != selected["mood"]
    tap("history", "useChoice:0")
    assert selected == js("s.draft")
    tap("twist", "nextTwist", "useTwist")
    assert js("!!s.draft.twist && compose(s).includes(s.draft.twist)")
    tap("twist", "untwist")
    assert js("!s.draft.twist")
    tap("pick:extra")
    p.fill("#text", "")
    tap("setValue")
    assert js('!s.draft.extra && !compose(s).includes("【追加条件】")')
    tap("menu", "settings", "pools", "poolTab:mood")
    original = p.input_value("#pool")
    p.fill("#pool", "   ")
    tap("savePool")
    assert "1件" in p.inner_text("#toast")
    p.fill("#pool", "静かな夜\n静かな夜\n\n朝の光")
    tap("savePool")
    assert js("s.pools.mood") == ["静かな夜", "朝の光"]
    tap("pools", "poolTab:mood", "poolReset", "savePool", "close")
    assert js(r's.pools.mood.join("\n")') == original
    print("triple, reroll, history, twist, clear, reset ok")

    sample = '星 & 空 <旅の記録> 「"夜"」\nsecond line'
    tap("extra")
    p.fill("#free", sample)
    tap("extraSave", "prompt")
    assert sample in p.input_value("#result")
    tap("close")
    p.evaluate("""async()=>{ await writeQueue }""")
    stale = ctx.new_page()
    stale.goto(url)
    stale.wait_for_function("!loading && storageReady")
    tap("save")
    p.fill("#title", "旅の記録")
    p.fill("#novel", sample)
    tap("saveBook")
    p.wait_for_function("!dlg.open")
    stale.locator('[data-act=lock]').first.tap()
    stale.wait_for_function('toast.textContent.includes("別のタブ")', timeout=5000)
    stale.close()
    p.reload()
    p.wait_for_function("!loading && storageReady")
    tap("menu", "shelf", "read")
    assert p.locator("article").text_content() == sample
    tap("close", "extra", "clearExtra", "extraSave")
    assert js("!s.draft.free && s.books[0].body") == sample
    assert not errors and not external, (errors, external)
    print("literal text preserved, stale edit refused, no external requests or page errors")
    ctx.close()


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("--help-page", action="store_true")
    parser.add_argument("--webkit", action="store_true")
    args = parser.parse_args()
    handler = partial(Handler, directory=Path(__file__).resolve().parents[1])
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = (pw.webkit.launch(executable_path=getenv("WEBKIT_PATH")) if args.webkit
                   else pw.chromium.launch(executable_path=which("chromium")))
        print(browser.version)
        flow(browser, f"http://127.0.0.1:{server.server_port}/", args.help_page)
        browser.close()
        server.shutdown()
