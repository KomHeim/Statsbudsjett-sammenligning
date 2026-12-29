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
        b = pw.chromium.launch(
            executable_path=os.getenv("CHROME"), args=["--no-sandbox"]
        )
        for w, url in [
            (1280, f"http://127.0.0.1:{server.server_port}/"),
            (390, (root / "index.html").as_uri()),
        ]:
            p = b.new_page(viewport={"width": w, "height": 900})
            p.set_default_timeout(10000)
            errors = []
            p.on("pageerror", lambda err: (errors.append(str(err)), print(err)))
            p.on("requestfailed", lambda r: print("failed", r.url))
            p.goto(url)
            p.wait_for_selector("#overview svg")
            assert "2 296,4" in p.inner_text("#overview").replace(chr(160)," ")
            assert "64,0 %" in p.inner_text("#overview")
            p.select_option("#start","2017")
            p.click('#siteMain a:has-text("Kommuner")')
            p.wait_for_selector("#pfChart svg")
            assert "13,6" in p.inner_text("#history")
            p.click('#siteSub a:has-text("Kommuneregnskap")')
            p.select_option("#kmTown","1506")
            p.wait_for_selector('#siteSub a[href*="kommune/day/1506"]')
            p.click('#siteSub a:has-text("Kommunekart")')
            p.wait_for_selector("#map")
            assert p.input_value("#town")=="1506"
            p.click('#siteMain a:has-text("Budsjett")')
            p.wait_for_selector("#overview svg")
            assert p.input_value("#start")=="2017"
            p.fill("#siteSearch","NAV")
            p.locator('#siteResults a[href*="etat/889640782"]').first.click()
            p.wait_for_selector(".driver")
            p.click('#siteSub a:has-text("Kjerneoppgaver")')
            p.wait_for_selector("#rsOrg")
            assert p.input_value("#rsOrg")=="889640782"
            p.click("#siteToggle")
            p.click('#siteMenu a:has-text("Nasjonal oversikt")')

            p.wait_for_selector("main h1")

            def check():
                assert not errors, errors
                assert p.evaluate(
                    "document.documentElement.scrollWidth<=innerWidth"
                ), p.url
                assert not any(
                    word in p.inner_text("main")
                    for word in ["undefined", "NaN", "null %", "[object Object]"]
                ), p.url
                if os.getenv("CAPTURE"):
                    p.screenshot(
                        path=str(
                            root
                            / ".cache"
                            / f"ui{w}{p.url.split('#')[-1].split('/')[0]}.png"
                        )
                    )

            check()
            assert p.locator(".tree a").count() == 12
            p.click("#siteToggle")
            p.click("#theme")
            p.click("#siteToggle")
            p.fill("#search", "NAV")
            p.locator('#matches a[href="#etat/889640782"]').click()
            p.wait_for_selector(".driver")
            check()
            assert "etterbetalingen" in p.inner_text(".passage")
            assert "Både bedre og svakere" in p.inner_text(".resultnote .verdict")
            p.click('a[href="#stat/889640782"]')
            p.wait_for_selector("#add")
            p.select_option("#add", index=1)
            p.wait_for_function(
                "location.hash.includes(',') && document.querySelectorAll('main > section:first-of-type tbody tr').length===2"
            )
            check()
            for tab, selector in [
                ("resultat", "#threshold"),
                ("budsjett", "#stageRows table"),
                ("kommune", "#map"),
                ("tester", "#area"),
                ("kontroll", "#kind"),
                ("innkjop", ".network"),
                ("rapport", "#print"),
                ("oversikt", ".tree"),
            ]:
                p.click("#siteToggle")
                p.click(f'#siteMenu a[href^="#{tab}"]')
                p.wait_for_selector(selector)
                check()
                if tab == "resultat":
                    p.select_option("#verdict", "all")
                    p.wait_for_function(
                        "document.querySelectorAll('main tbody tr').length===2"
                    )
                    assert "Diskrimineringsnemnda" in p.inner_text("main")
                    p.select_option("#threshold", "strict")
                    p.wait_for_selector("main section .tip")
                    assert p.locator("main tbody tr").count() == 0
                    check()
                if tab == "budsjett":
                    p.select_option("#stageScope", "kjerne")
                    p.wait_for_function(
                        "document.querySelector('#stageBody')?.textContent.includes('2 073,07'.replace(' ',String.fromCharCode(160)))"
                    )
                    p.fill("#stageQuery", "605.01")
                    p.locator("#stageRows a").first.click()
                    p.wait_for_selector(".stageBar")
                    assert "15 194 069 000" in p.inner_text(
                        ".stageBar:nth-child(4)"
                    ).replace(chr(160), " ")
                    check()
                    p.select_option("#stageYear", "2026")
                    p.wait_for_function(
                        "document.querySelector('.stageBar:nth-child(4) b')?.textContent==='–'"
                    )
                    p.select_option("#stageSide", "inn")
                    p.wait_for_function(
                        "location.hash.includes('/inn/') && document.querySelector('#stageOrder')"
                    )
                    p.select_option("#stageOrder", "revision")
                    assert p.locator("#stageRows tbody tr").count() > 100
                    p.select_option("#stageYear", "2010")
                    p.wait_for_function(
                        "document.querySelector('#stageBody')?.textContent.includes('Samlet vårstatus')"
                    )
                    check()
                if tab == "kommune":
                    assert p.locator("#map path").count() == 357
                    p.click("#zoom")
                    p.select_option("#town", "0301")
                    p.wait_for_function("location.hash.endsWith('0301')")
                    p.select_option("#field", "exam")
                    p.wait_for_function("location.hash.endsWith('exam/0301')")
                    check()
                if tab == "tester":
                    assert p.locator("details").count() == 42
                    p.select_option("#area", index=1)
                    p.wait_for_function(
                        "document.querySelectorAll('details').length<42"
                    )
                    assert p.locator("details").count() > 0
                    p.locator("summary").first.click()
                    check()
                if tab == "kontroll":
                    p.select_option("#kind", "dec")
                    p.wait_for_function("location.hash.includes('/dec/')")
                    for ext in ["json", "csv"]:
                        with p.expect_download() as d:
                            p.click(f'[data-save="{ext}"]')
                        assert d.value.suggested_filename.endswith(ext)
            p.locator(".tree a").first.click()
            p.wait_for_selector("#dialog[open]")
            p.click("#postStages summary")
            p.wait_for_selector(".postStep")
            assert p.locator(".postStep").count()==4
            p.locator('#dialog a[href*="oversikt/index.html#budsjett"]').first.click()
            p.wait_for_selector(".stageBar")
            check()
            p.click("#siteToggle")
            p.click('#siteMenu a[href^="#historikk"]')
            p.wait_for_selector("#pfTown")
            assert p.input_value("#pfTown")=="0301"
            p.select_option("#pfTown", "1506")
            p.wait_for_selector("#pfChart svg")
            p.select_option("#pfPeriod","2017/2025")
            p.wait_for_selector('#history a:has-text("Vis 2020–2025")')
            p.click('#history a:has-text("Vis 2020–2025")')
            p.wait_for_selector("#pfChart svg")
            p.click('#history summary:has-text("Alle indikatorer")')
            p.click('#history a:has-text("Kommunal omsorg")')
            p.wait_for_selector("#hSource")
            p.select_option("#hFrom", "2020")
            p.wait_for_function(
                "document.querySelectorAll('#history tbody tr').length===6"
            )
            assert "Helsetjenester i hjemmet" in p.inner_text(
                "#history h2:first-of-type >> nth=0"
            )
            check()
            p.click("#hAll")
            p.wait_for_function(
                "document.querySelectorAll('#history tbody tr').length>=9"
            )
            for src in ["ssb", "npr", "sf", "st", "dbh", "kpr"]:
                p.select_option("#hSource", src)
                p.wait_for_function(
                    "s=>document.querySelector('#hSource')?.value===s && document.querySelectorAll('#history tbody tr').length>0",
                    arg=src,
                )
                check()
            with p.expect_download() as downloaded:
                p.click('#history [data-save="json"]')
            import json

            assert any(
                r["år"] == "2025" and r["verdi"] == 1138
                for r in json.load(open(downloaded.value.path()))
            )
            p.click('#siteMain a[href="#sjekk"]')
            p.wait_for_selector("#checkQuery")
            p.fill("#checkQuery", "Molde")
            assert "Molde" in p.inner_text("#checkRows")
            p.locator("#checkRows summary").first.click()
            check()
            for tab in range(20, 29):
                p.click(f'.checkTabs a[href^="#sjekk/{tab}/"]')
                p.wait_for_selector(
                    f'.checkTabs a[aria-current="page"][href^="#sjekk/{tab}/"]'
                )
                p.wait_for_selector("#checks tbody tr")
                check()
                if tab == 21:
                    for key in [
                        "gap",
                        "consult",
                        "lead",
                        "home",
                        "signal",
                        "opposite",
                        "day",
                    ]:
                        p.select_option("#checkKind", key)
                        p.wait_for_function(
                            "key=>location.hash.includes('/'+key+'/') && document.querySelector('#checkRows tbody tr')",
                            arg=key,
                        )
                        check()
                if tab == 28:
                    before = p.inner_text("#trajectory")
                    p.focus("#saving")
                    p.keyboard.press("ArrowRight")
                    assert p.inner_text("#trajectory") != before
                    check()
                else:
                    p.locator("#checkRows summary").first.click()
                    check()
            with p.expect_download() as downloaded:
                p.click('#checks [data-save="json"]')
            assert len(json.load(open(downloaded.value.path()))) == 10
            print(w, "OK")
            p.close()
        b.close()
finally:
    server.shutdown()
