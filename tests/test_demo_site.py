"""End-to-end smoke tests for the static demo (Playwright + Chromium).

    pip install pytest playwright && playwright install chromium
    pytest -q tests
"""
import functools
import http.server
import pathlib
import threading

import pytest
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
PAGES = ["index.html", "login.html", "register.html", "admin-login.html", "dashboard.html",
         "profile.html", "chatbot.html", "complaintstatus.html", "admin-dashboard.html",
         "admin-complaints.html", "admin-alerts.html"]


@pytest.fixture(scope="session")
def base_url():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{httpd.server_address[1]}"
    httpd.shutdown()


@pytest.fixture(scope="session")
def browser():
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        yield b
        b.close()


@pytest.fixture()
def page(browser):
    ctx = browser.new_context()
    ctx.route("**/*.mp4", lambda r: r.fulfill(status=204, body=""))
    p = ctx.new_page()
    p.errors = []
    p.on("pageerror", lambda e: p.errors.append(str(e)))
    p.on("dialog", lambda d: d.accept())
    yield p
    ctx.close()


@pytest.mark.parametrize("name", PAGES)
def test_page_loads_without_js_errors(page, base_url, name):
    page.goto(f"{base_url}/{name}", wait_until="domcontentloaded")
    page.wait_for_timeout(800)
    assert page.errors == []
    assert page.locator("text=Demo mode").count() == 1


def test_no_broken_internal_links(base_url):
    import re
    for name in PAGES:
        html = (ROOT / name).read_text()
        for href in re.findall(r'\s(?:href|src)="([^"#:]+)"', html):
            if href.startswith(("//", "data")) or "{" in href:
                continue
            assert (ROOT / href.split("?")[0]).exists(), f"{name} -> {href}"


def test_student_login_goes_to_dashboard(page, base_url):
    page.goto(f"{base_url}/login.html")
    page.fill('input[name="email"]', "student@demo.local")
    page.fill('input[name="password"]', "anything")
    page.click('button[type="submit"]')
    page.wait_for_url("**/dashboard.html")


def test_admin_login_goes_to_admin_dashboard(page, base_url):
    page.goto(f"{base_url}/admin-login.html")
    page.fill('input[name="email"]', "admin@demo.local")
    page.fill('input[name="password"]', "anything")
    page.click('button[type="submit"]')
    page.wait_for_url("**/admin-dashboard.html")


def test_chatbot_answers(page, base_url):
    page.goto(f"{base_url}/chatbot.html")
    page.fill('input[x-model="newMessage"]', "how do I check my status?")
    page.keyboard.press("Enter")
    page.wait_for_selector("text=Complaint Status", timeout=5000)


def test_mock_api_contract(page, base_url):
    page.goto(f"{base_url}/admin-complaints.html")
    res = page.evaluate("""async () => {
        const a = await (await fetch('/admin/update_status/1', {method:'POST', body: JSON.stringify({status:'resolved'})})).json();
        const b = await fetch('/admin/update_status/1', {method:'POST', body: JSON.stringify({status:'bogus'})});
        const fd = new FormData(); fd.append('file', new Blob(['x']), 'r.webm');
        const c = await (await fetch('/api/predict', {method:'POST', body: fd})).json();
        return {a, bStatus: b.status, c};
    }""")
    assert res["a"]["message"].startswith("Status updated")
    assert res["bStatus"] == 400
    assert res["c"]["emotion"] in {"angry", "fear", "happy", "neutral", "sad"}
    assert abs(sum(res["c"]["confidence_scores"].values()) - 1) < 0.01
