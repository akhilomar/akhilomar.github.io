"""Smoke test. Run: python check.py [desktop|mobile|reduced] [screenshot folder]   (needs playwright and Chrome)"""
import pathlib, sys
from playwright.sync_api import sync_playwright

mode = sys.argv[1] if len(sys.argv) > 1 else "desktop"
shots = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else None
page_url = (pathlib.Path(__file__).parent / "index.html").resolve().as_uri()

with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome")
    size = {"width": 390, "height": 844} if mode == "mobile" else {"width": 1366, "height": 768}
    page = browser.new_page(viewport=size, reduced_motion="reduce" if mode == "reduced" else "no-preference")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("requestfailed", lambda r: errors.append(r.url))
    page.goto(page_url)

    def shot(name):
        if shots:
            page.wait_for_timeout(700)
            page.screenshot(path=shots / f"{mode}-{name}.png")

    def jump(y):
        page.evaluate("y => scrollTo({top: y, behavior: 'instant'})", y)
        page.wait_for_timeout(150)

    shot("hero")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "page scrolls sideways"

    top, span = page.evaluate("(() => { const j = document.querySelector('#journey'); return [j.offsetTop, j.offsetHeight - innerHeight] })()")
    for step, at in enumerate((.1, .5, .95)):
        jump(top + span * at)
        assert page.get_attribute("#journey", "data-step") == str(step)
        shot(f"phone{step}")

    for section in ("about", "projects", "cv", "contact"):
        jump(page.evaluate("id => document.getElementById(id).getBoundingClientRect().top + scrollY", section))
        shot(section)

    total = page.locator(".card").count()
    page.locator(".filters").get_by_role("button", name="Power BI", exact=True).click()
    shown = page.locator(".card:visible")
    assert 0 < shown.count() < total
    assert all("Power BI" in t for t in shown.all_inner_texts())
    page.locator(".filters").get_by_role("button", name="All", exact=True).click()
    assert page.locator(".card:visible").count() == total

    page.locator(".nav button").click()
    page.get_by_role("button", name="We'd like to hire you").click()
    assert page.locator("#chat .log a[href^='mailto:']").is_visible()
    shot("chat")
    page.keyboard.press("Escape")
    assert not page.locator("#chat").is_visible()

    for name in ("LinkedIn", "GitHub", "LeetCode"):
        assert page.locator(".hero .social").get_by_role("link", name=name).is_visible()
    away = page.evaluate("[...document.querySelectorAll('a[href^=http], a[href$=\".pdf\"]')].filter(a => a.target != '_blank').map(a => a.href)")
    assert not away, f"leaves the site in the same tab: {away}"

    person = page.evaluate("JSON.parse(document.querySelector('script[type=\"application/ld+json\"]').textContent).mainEntity")
    assert person["name"] == "Akhil Omar"
    root = pathlib.Path(__file__).parent
    base = page.get_attribute("link[rel=canonical]", "href")
    for url in (page.get_attribute("meta[property='og:image']", "content"), person["image"]):
        assert url.startswith(base) and (root / url[len(base):]).is_file(), url
    assert f"<loc>{base}</loc>" in (root / "sitemap.xml").read_text() and base in (root / "robots.txt").read_text()

    broken = page.evaluate("[...document.querySelectorAll('a[href^=\"#\"]')].filter(a => !document.querySelector(a.hash)).map(a => a.hash)")
    assert not broken, broken
    if shots:
        page.screenshot(path=shots / f"{mode}-full.png", full_page=True)
    page.get_by_role("link", name="Quick answers").click()
    assert page.locator(".answers h2").count() == 8
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "answers page scrolls sideways"
    shot("answers")
    page.get_by_role("link", name="Back to portfolio").click()
    assert page.locator("#journey").count() == 1
    page.get_by_role("link", name="For recruiters").click()
    assert page.locator("a[href$='.pdf']").is_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "recruiter page scrolls sideways"
    shot("hire")
    if shots:
        page.screenshot(path=shots / f"{mode}-hirefull.png", full_page=True)
    assert not errors, errors
    browser.close()
print(mode, "ok")
