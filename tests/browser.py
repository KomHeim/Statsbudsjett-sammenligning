from playwright.sync_api import sync_playwright
from pathlib import Path
import os

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROME"), args=["--no-sandbox"])
    p = b.new_page(viewport={"width": 1280, "height": 940})
    p.set_default_timeout(5000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("console", lambda e: print(e.text[:320]) if e.type == "error" else None)
    base = (Path(__file__).resolve().parents[1] / "index.html").as_uri()

    def check():
        assert not errors, errors
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"), p.url
        for word in ("NaN", "undefined", "Kunne ikke åpne revisjonsdata", "null %"):
            assert word not in p.inner_text("#audit"), (word, p.url)

    try:
        p.goto(base + "#revisjon")
        p.wait_for_selector("#avCount")
        print(p.inner_text("#avCount"))
        check()
        for kind in (
            "dec",
            "consult",
            "current",
            "step",
            "output",
            "peer",
            "activity",
            "gap",
        ):
            p.select_option("#avKind", kind)
            if kind == "current" and not p.locator(".avRow").count():
                continue
            p.locator(".avRow").first.click()
            p.wait_for_selector("#avDraft")
            check()
            p.click("#avDraft summary")
            v = p.input_value("#avLetter")
            assert "\n" in v and "Jeg ber om" in v
            print(kind, v[:55])
            if kind == "step":
                p.locator("[data-avpost]").first.click()
                p.wait_for_selector("dialog[open]")
                p.keyboard.press("Escape")
            if kind == "dec":
                p.set_viewport_size({"width": 390, "height": 830})
                p.evaluate("window.scrollTo(0,0)")
                check()
            p.go_back()
            p.wait_for_selector("#avCount")
        p.select_option("#avKind", "")
        p.fill("#avFind", "Skatteetaten")
        with p.expect_download() as f:
            p.click("#avCsv")
        print("CSV", f.value.suggested_filename)
        with p.expect_download() as f:
            p.click("#avJson")
        print("JSON", f.value.suggested_filename)
        for key, selector in [
            ("kommune/1506", "#avTown"),
            ("etat/889640782", "#avEntity"),
            ("tester", ".avTest"),
            ("metode", "#avManifest"),
        ]:
            p.goto(base + "#revisjon/" + key)
            p.wait_for_selector(selector)
            check()
            if key.startswith("kommune"):
                p.locator("#audit summary").first.click()
                check()
            if key == "tester":
                assert p.locator(".avTest").count() == 16
                p.locator(".avTest summary").first.click()
                check()
        p.click('#siteMain a[href="#budsjett"]')
        p.wait_for_selector("#page")
        p.click("#siteToggle")
        p.click('#siteMenu a[href="#revisjon"]')
        p.wait_for_selector("#avCount")
        check()
        for width in [390, 1280]:
            p.set_viewport_size({"width": width, "height": 920})
            for slug in [
                "strom/921221967",
                "strom/971032081/ted/2025",
                "strom/864139442/grant",
                "strom/alle/national",
                "kostnad/dual",
                "kostnad/1506",
                "monster/signal",
                "monster/shift",
                "leveranse",
                "leveranse/915429785",
                "kilder/889640782",
            ]:
                p.goto(base + "#revisjon/" + slug)
                p.wait_for_selector("#trList .trRow")
                p.locator("#trList .trRow>summary").first.click()
                check()
            p.select_option("#trTopic", "benefit")
            p.wait_for_selector("#trList .trRow")
            p.goto(base + "#revisjon/strom")
            p.wait_for_selector(".trGraph")
            p.fill("#trQ", "Molde kommune")
            p.wait_for_selector("#trList .trRow")
            p.locator(".trRow>summary").first.click()
            with p.expect_download() as dl:
                p.click("#trCsv")
            assert "93551-2026" in dl.value.path().read_text()
            p.select_option("#trKind", "grant")
            p.wait_for_url(base + "#revisjon/strom/alle/grant/alle")
            p.wait_for_selector("#trList .trRow")
            p.select_option("#trFlag", "overlap")
            p.locator(".trRow>summary").first.click()
            assert "Samme mottaker" in p.inner_text("#trList")
            check()
            p.goto(base + "#revisjon/monster")
            with p.expect_download() as dl:
                p.click("#trPanel")
            assert dl.value.suggested_filename == "panel.json"
            check()
    finally:
        print("errors", errors)
        b.close()
