"""Run with an existing Python Playwright + Chromium and a mock Vite build.
Usage: python tests/review_browser.py [path_to_mock_dist] [path_to_client_dist]
Only ephemeral loopback origins and new, nonpersistent browser contexts are used.
"""
import functools
import http.server
import re
import sys
import threading
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


class App(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if not Path(self.translate_path(self.path)).is_file():
            self.path = "/index.html"
        super().do_GET()


def serve(folder):
    assert (folder / "index.html").is_file(), f"Missing build in {folder}"
    handler = functools.partial(App, directory=str(folder.resolve()))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, f"http://127.0.0.1:{server.server_port}"


def page_for(browser, url, owner=False):
    context = browser.new_context(viewport={"width": 390, "height": 844}, timezone_id="Asia/Baghdad")
    # Block outgoing traffic, including fonts and any configured API.
    context.route("**/*", lambda r: r.continue_() if r.request.url.startswith(url + "/") else r.abort())
    page = context.new_page()
    page.set_default_timeout(5000)
    page.goto(url)
    expect(page.get_by_text("إعادة ضبط البيانات")).to_be_visible()
    page.get_by_text("أنا صاحب المولدة" if owner else "أنا مشترك", exact=True).click()
    return page


def db(page):
    return page.evaluate("JSON.parse(localStorage.getItem('amperi-mock-v2'))")


def button(page, text):
    return page.get_by_role("button", name=text).first


def payment_checks(browser, url):
    page = page_for(browser, url)
    page.goto(url + "/customer/family")
    code = page.locator("#bill-code")
    code.fill("AMP-1002")
    button(page, "بحث عن الفاتورة").click()
    expect(page.locator('a[href="/customer/pay/14"]')).to_be_visible()
    code.fill("AMP-1007")
    expect(page.locator('a[href^="/customer/pay/"]')).to_have_count(0)
    button(page, "بحث عن الفاتورة").click()
    code.fill("AMP-1002")
    page.wait_for_timeout(550)
    expect(page.locator('a[href^="/customer/pay/"]')).to_have_count(0)
    page.goto(url + "/customer/pay/13")
    sheet = page.get_by_role("dialog")
    expect(sheet).to_contain_text("AMP-1001")
    page.set_viewport_size({"width": 568, "height": 320})
    page.wait_for_timeout(400)
    assert sheet.bounding_box()["y"] >= 0
    for text in ["المستفيد", "تأكيد الدفع"]:
        control = sheet.get_by_text(text, exact=True)
        control.scroll_into_view_if_needed()
        expect(control).to_be_in_viewport()
    page.set_viewport_size({"width": 390, "height": 844})
    other = page.context.new_page()
    other.goto(url + "/customer/pay/14")
    expect(other.get_by_role("dialog")).to_contain_text("AMP-1002")
    for tab in [page, other]:
        button(tab, "تأكيد الدفع").click()
        expect(tab.get_by_text("تم الدفع بنجاح!")).to_be_visible()
    assert other.url != page.url
    page.reload()
    expect(page.get_by_text("AMP-1001", exact=True)).to_be_visible()
    assert all(b["status"] == "paid" for b in db(page)["bills"] if b["code"] in ["AMP-1001", "AMP-1002"])
    page.context.close()


def issue_checks(browser, url):
    page = page_for(browser, url, owner=True)
    page.goto(url + "/owner/bills/issue")
    group = page.get_by_role("group", name="شهر الفاتورة")
    group.get_by_role("button").nth(1).click()
    button(page, "إصدار الفواتير").click()
    button(page, "نعم").click()
    expect(page.get_by_text(re.compile("صدرت 8 فواتير"))).to_be_visible()
    expect(page.get_by_role("dialog")).to_have_count(0)
    future = db(page)["bills"][-8]
    page.get_by_text("عرض الفواتير", exact=True).click()
    expect(page.get_by_text(future["code"], exact=True)).to_be_visible()
    page.goto(url + "/owner/collect/cash")
    expect(button(page, future["code"])).to_be_visible()
    page.get_by_text("تبديل الحساب", exact=True).first.click()
    page.get_by_text("أنا مشترك", exact=True).click()
    page.goto(url + "/customer/pay/" + str(future["id"]))
    button(page, "تأكيد الدفع").click()
    expect(page.get_by_text("تم الدفع بنجاح!")).to_be_visible()
    page.goto(url + "/customer")
    expect(page.locator('a[href="/customer/pay/13"]')).to_be_visible()
    expect(page.get_by_text("لا يوجد مبلغ مستحق")).to_have_count(0)
    page.context.close()


def csv_checks(browser, url):
    page = page_for(browser, url, owner=True)
    page.goto(url + "/owner/subscribers/import")
    header = "name,phone,amps,line\n"
    a = header + "ALPHA,07799999991,5,golden"
    b = header + "BRAVO,07799999992,4,normal"

    def choose(text):
        page.locator("input[type=file]").set_input_files(
            {"name": "same.csv", "mimeType": "text/csv", "buffer": text.encode()}
        )

    def drop(text):
        page.locator("h2").first.evaluate("""(target, text) => {
          const transfer = new DataTransfer()
          transfer.items.add(new File([text], 'same.csv', {type:'text/csv'}))
          target.dispatchEvent(new DragEvent('drop', {bubbles:true,cancelable:true,dataTransfer:transfer}))
        }""", text)

    choose(a)
    page.wait_for_timeout(100)
    drop("bad")
    page.wait_for_timeout(550)
    expect(page.get_by_text("ALPHA")).to_have_count(0)
    choose(a)
    page.wait_for_timeout(210)
    drop(b)
    page.wait_for_timeout(185)
    expect(page.get_by_text("ALPHA")).to_have_count(0)
    expect(page.get_by_text("BRAVO")).to_be_visible()
    button(page, "استيراد الصفوف").click()
    expect(page.get_by_role("dialog")).to_contain_text("same.csv")
    button(page, "تأكيد الاستيراد").click()
    expect(page.get_by_text(re.compile("أُضيف مشترك واحد"))).to_be_visible()
    assert db(page)["subscribers"][-1]["name"] == "BRAVO"
    choose(header + "\n".join(f"ROW{i},07791{i:06},4,normal" for i in range(2000)))
    expect(page.locator("main li")).to_have_count(50)
    button(page, "التالي").click()
    expect(page.get_by_text("ROW50", exact=True)).to_be_visible()
    page.context.close()


def subscriber_checks(browser, url):
    page = page_for(browser, url, owner=True)
    page.goto(url + "/owner/subscribers")
    button(page, "إضافة").click()
    sheet = page.get_by_role("dialog")
    fields = sheet.locator("input")
    save = button(page, "إضافة المشترك")
    save.click()
    expect(fields.nth(0)).to_be_focused()
    fields.nth(0).fill("Test")
    fields.nth(1).fill("07701234567x")
    fields.nth(2).fill("1e3")
    save.click()
    expect(fields.nth(1)).to_be_focused()
    expect(fields.nth(2)).to_have_attribute("aria-invalid", "true")
    fields.nth(1).fill("+9647701234567")
    fields.nth(2).fill("٥")
    save.click()
    expect(sheet.get_by_text("رقم الهاتف مسجّل مسبقاً")).to_be_visible()
    assert len(db(page)["subscribers"]) == 8
    fields.nth(1).fill("07799999990")
    save.click()
    expect(sheet).to_have_count(0)
    assert db(page)["subscribers"][-1]["amps"] == 5

    # Simulate an aged outstanding bill only in this disposable context.
    page.evaluate("""() => {
      const data = JSON.parse(localStorage.getItem('amperi-mock-v2'))
      const bill = data.bills.find(b => b.code === 'AMP-1002')
      Object.assign(bill, {month:'2020-01', issued_at:'2020-01-01T12:00:00', due_date:'2020-01-11'})
      localStorage.setItem('amperi-mock-v2', JSON.stringify(data))
    }""")
    page.goto(url + "/owner/late")
    page.locator('a[href="/owner/collect/cash?bill=14"]').click()
    expect(page.get_by_text("AMP-1002", exact=True)).to_be_visible()
    button(page, "تأكيد استلام").click()
    page.get_by_text("تم", exact=True).click()
    expect(page).to_have_url(url + "/owner/collect?month=2020-01")
    expect(page.get_by_text("AMP-1002", exact=True)).to_be_visible()
    page.context.close()


def client_checks(browser, url):
    context = browser.new_context(service_workers="block")
    response = [200, "[]"]
    posts = []

    def handle(route):
        req = route.request
        if req.resource_type in ("fetch", "xhr"):
            if req.method == "POST":
                posts.append(req.post_data_buffer)
            if not response[0]:
                return route.abort()
            return route.fulfill(status=response[0], body=response[1], content_type="application/json",
                                 headers={"Access-Control-Allow-Origin": url})
        if req.url.startswith(url + "/"):
            return route.continue_()
        route.abort()

    context.route("**/*", handle)
    page = context.new_page()
    page.goto(url)
    expect(page.get_by_text("إعادة ضبط البيانات")).to_have_count(0)
    page.get_by_text("أنا صاحب المولدة", exact=True).click()
    page.goto(url + "/owner/subscribers/import")
    picker = page.locator("input[type=file]")
    submit = button(page, "استيراد الصفوف")
    content = b"name,phone,amps,line\nAlice,07799999999,3,normal"

    def choose(data=content):
        picker.set_input_files({"name": "file.csv", "mimeType": "text/csv", "buffer": data})

    choose(b"bad header")
    expect(page.get_by_text(re.compile("يجب أن يبدأ الملف"))).to_be_visible()
    for status, payload in [(200, "{}"), (200, "[{}]"), (200, "null"), (200, "invalid"),
                            (0, ""), (500, "{}"), (400, '{"error":{"code":"VALIDATION_ERROR","message":"طلب غير صالح"}}')]:
        response[:] = [status, payload]
        choose()
        msg = "الاتصال بالخادم" if status in (0, 500) else "طلب غير صالح" if status == 400 else "التحقق من بيانات المشتركين"
        expect(page.get_by_text(re.compile(msg))).to_be_visible()
        expect(submit).to_have_count(0)
    assert posts == []
    for payload in ["{}", "null", '{"imported":2,"skipped":0,"errors":[]}', '{"imported":1,"skipped":0,"errors":[]}']:
        response[:] = [200, "[]"]
        choose()
        expect(submit).to_be_enabled()
        submit.click()
        response[:] = [200, payload]
        button(page, "تأكيد الاستيراد").click()
        msg = "أُضيف مشترك واحد" if '"imported":1' in payload else "تحقّق من قائمة المشتركين"
        expect(page.get_by_text(re.compile(msg))).to_be_visible()
        expect(submit).to_have_count(0)
    assert len(posts) == 4 and all(content in body and b'filename="file.csv"' in body for body in posts)
    context.close()


def run(browser, folder, checks):
    server, url = serve(folder)
    try:
        for check in checks:
            check(browser, url)
            print(check.__name__, "passed")
    finally:
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        chromium = pw.chromium.launch()
        run(chromium, Path(sys.argv[1] if len(sys.argv) > 1 else "dist"), [payment_checks, issue_checks, csv_checks, subscriber_checks])
        if len(sys.argv) > 2:
            run(chromium, Path(sys.argv[2]), [client_checks])
        chromium.close()
