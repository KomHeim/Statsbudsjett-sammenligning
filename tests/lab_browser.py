import os, threading
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Static, directory=str(root)))
threading.Thread(target=server.serve_forever, daemon=True).start()
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=os.getenv("CHROME"), args=["--no-sandbox"]
        )
        urls = [
            (root / "analyse/index.html").as_uri(),
            f"http://127.0.0.1:{server.server_port}/analyse/index.html",
        ]
        for width, url in [(390, urls[0]), (1280, urls[1]), (390, urls[1])]:
            p = browser.new_page(viewport={"width": width, "height": 850})
            p.set_default_timeout(8000)
            errors = []
            requests = []
            p.on(
                "pageerror",
                lambda err: (errors.append(str(err)), print(err, flush=True)),
            )
            p.on("request", lambda req: requests.append(req.url))

            def check():
                assert not errors, errors
                assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"), (
                    width,
                    p.url,
                )
                assert all(
                    n not in p.inner_text("#screen")
                    for n in ["NaN", "undefined", "Kunne ikke", "Infinity"]
                ), p.url

            def visit(slug):
                p.goto(url + "#" + slug)
                p.wait_for_selector("#screen:not([aria-busy=true]) h1")
                p.wait_for_function(
                    "s=>document.getElementById('screen').dataset.route==='#'+s",
                    arg=slug,
                )
                check()

            visit("kommune/1506")
            assert "Molde" in p.inner_text("#screen")
            if url == urls[1]:
                assert len([x for x in requests if "/api/" in x]) == 2
                assert not any("/local.js" in x for x in requests)
            visit("kommune/0301")
            visit("universitet/874789542")
            visit("historikk")
            p.select_option("#history", "front")
            p.wait_for_selector("text=Samme 142", timeout=4000)
            check()
            visit("historikk/ledere")
            visit("norden/GF07/2024/pps")
            assert "Norge" in p.inner_text(".scroller")
            visit("norden/GF0405/2001/percent")
            visit("modell/800")
            p.locator("#wage").focus()
            p.keyboard.press("ArrowRight")
            assert p.locator("#wage").input_value() == "1"
            p.reload()
            p.wait_for_selector("#wage")
            assert p.locator("#wage").input_value() == "1"
            p.select_option("#ledger", "purchase")
            p.wait_for_selector("#postRows table")
            check()
            with p.expect_download() as dl:
                p.click("#json")
            assert dl.value.suggested_filename == "budsjettmodell.json"
            p.click("#reset")
            p.wait_for_function("()=>document.getElementById('wage')?.value==='0'")
            visit("data")
            assert not any(r.startswith("https://") for r in requests), requests
            print(width, url, "OK")
            p.close()
        browser.close()
finally:
    server.shutdown()
