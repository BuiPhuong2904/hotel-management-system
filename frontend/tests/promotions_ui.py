"""Acceptance against a running test backend and frontend.
QA_WEB_URL, QA_API_URL, QA_PASS and QA_STAFF_TOKEN must target an isolated test fixture.
Requires Python Playwright with Chromium and curl.
"""
import json
import os
import secrets
import subprocess

from playwright.sync_api import expect, sync_playwright

web = os.environ['QA_WEB_URL']
api = os.environ['QA_API_URL']
code = 'QA54_' + secrets.token_hex(4).upper()


def curl(method, path, token, expected, body=None):
    args = ['curl', '-sS', '--max-time', '10', '-w', '\n%{http_code}',
            '-X', method, '-H', 'Authorization: Bearer ' + token, api + path]
    if body is not None:
        args += ['-H', 'Content-Type: application/json', '--data-binary', json.dumps(body)]
    raw, status = subprocess.check_output(args, text=True).rsplit('\n', 1)
    result = json.loads(raw)
    assert int(status) == expected, (status, result)
    return result.get('data')


with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    context = browser.new_context()
    # The app's existing API origin is mapped to this isolated test server.
    context.route('http://localhost:5000/api/v1/**',
                  lambda route: route.continue_(url=route.request.url.replace('http://localhost:5000/api/v1', api)))
    page = context.new_page()
    button = lambda name: page.get_by_role('button', name=name, exact=True)
    page.goto(web + '/promotions')
    expect(page).to_have_url(web + '/login?redirect=/promotions')
    page.get_by_placeholder('Nhập tên tài khoản hoặc email...').fill('admin')
    page.get_by_placeholder('Nhập mật khẩu...').fill(os.environ['QA_PASS'])
    button('Đăng nhập').click()
    expect(button('Thêm khuyến mãi')).to_be_visible()
    token = page.evaluate("sessionStorage.getItem('roomToken')")
    rid = None
    try:
        button('Thêm khuyến mãi').click()
        fields = dict(code=code, discountPercent='10', maxDiscount='100000',
                      startDate='2026-01-01', endDate='2099-12-31', usageLimit='2')
        for name, value in fields.items():
            page.locator('[name=' + name + ']').fill(value)
        with page.expect_response(lambda r: r.request.method == 'POST' and r.url.endswith('/promotions')) as reply:
            button('Tạo mã mới').click()
        assert reply.value.status == 201
        rid = reply.value.json()['data']['PromoID']
        path = '/promotions/' + str(rid)
        row = curl('GET', path, token, 200)
        # Change data through API after the list was fetched. Drawer must fetch fresh detail.
        curl('PUT', path, token, 200, dict(row, StartDate='2026-01-01', EndDate='2099-12-31', Note='Fresh detail from API'))
        button('Xem chi tiết ' + code).click()
        expect(page.get_by_text('Fresh detail from API', exact=True)).to_be_visible()
        button('Tạm ngưng chiến dịch').click()
        button('Tạm ngưng').click()
        expect(button('Kích hoạt lại chiến dịch')).to_be_visible()
        curl('GET', '/promotions/check?code=' + code, token, 404)
        button('Kích hoạt lại chiến dịch').click()
        button('Kích hoạt').click()
        expect(button('Tạm ngưng chiến dịch')).to_be_visible()
        assert curl('GET', '/promotions/check?code=' + code, token, 200)['RemainingUses'] == 2
        button('Đóng chi tiết khuyến mãi').click()
        button('Sửa ' + code).click()
        page.locator('[name=usageLimit]').fill('5')
        button('Lưu thay đổi').click()
        expect(button('Lưu thay đổi')).to_have_count(0)
        expect(button('Sửa ' + code)).to_be_visible()
        page.reload()
        expect(page.get_by_role('row').filter(has_text=code)).to_contain_text('Hạn mức: 5')
        # Real network abort, followed by retry, must preserve server data and the form.
        page.route('**/api/v1/promotions/*', lambda route: route.abort()
                   if route.request.method == 'PUT' else route.continue_())
        button('Sửa ' + code).click()
        page.locator('[name=usageLimit]').fill('6')
        button('Lưu thay đổi').click()
        expect(page.get_by_role('alert')).to_contain_text('Không lưu được')
        expect(page.locator('[name=usageLimit]')).to_have_value('6')
        assert curl('GET', path, token, 200)['UsageLimit'] == 5
        page.unroute('**/api/v1/promotions/*')
        button('Lưu thay đổi').click()
        expect(button('Lưu thay đổi')).to_have_count(0)
        expect(button('Sửa ' + code)).to_be_visible()
        assert curl('GET', path, token, 200)['UsageLimit'] == 6
        # Detail loading error and retry.
        page.route('**/api/v1/promotions/' + str(rid), lambda route: route.abort())
        button('Xem chi tiết ' + code).click()
        expect(page.get_by_role('alert')).to_contain_text('Không tải được chi tiết')
        page.unroute('**/api/v1/promotions/' + str(rid))
        button('Thử lại').click()
        expect(button('Tạm ngưng chiến dịch')).to_be_visible()
        button('Đóng chi tiết khuyến mãi').click()
        # Invalid token during write must trigger a real backend 401.
        page.route('**/api/v1/promotions/' + str(rid),
                   lambda route: route.continue_(url=api + path, headers={
                       **route.request.headers, 'authorization': 'Bearer invalid'
                   }) if route.request.method == 'DELETE' else route.continue_())
        page.get_by_label('Tìm theo mã khuyến mãi').fill(code)
        button('Xóa ' + code).click()
        button('Xác nhận xóa').click()
        expect(page).to_have_url(web + '/login?redirect=/promotions')
        assert curl('GET', path, token, 200)['PromoCode'] == code
        page.unroute('**/api/v1/promotions/' + str(rid))
        page.evaluate("(t)=>sessionStorage.setItem('roomToken',t)", token)
        page.goto(web + '/promotions')
        button('Xóa ' + code).click()
        button('Xác nhận xóa').click()
        expect(page.get_by_role('row').filter(has_text=code)).to_have_count(0)
        page.reload()
        expect(button('Thêm khuyến mãi')).to_be_visible()
        curl('GET', path, token, 404)
        # Another Admin deletes a code after the list loaded.
        extra = curl('POST', '/promotions', token, 201, dict(
            PromoCode=code + '_DEL', DiscountPercent=10, MaxDiscountAmount=100000,
            StartDate='2026-01-01', EndDate='2099-12-31'))
        page.reload()
        expect(button('Xem chi tiết ' + code + '_DEL')).to_be_visible()
        curl('DELETE', '/promotions/' + str(extra['PromoID']), token, 200)
        button('Xem chi tiết ' + code + '_DEL').click()
        expect(page.get_by_role('alert')).to_contain_text('đã bị xóa')
        button('Đóng chi tiết khuyến mãi').click()
        # List network failure, retry and Staff authorization use real API responses.
        page.route('**/api/v1/promotions', lambda route: route.abort())
        page.reload()
        expect(page.get_by_role('alert')).to_contain_text('Không tải được danh sách')
        page.unroute('**/api/v1/promotions')
        button('Thử lại').click()
        expect(button('Thêm khuyến mãi')).to_be_visible()
        staff = context.new_page()
        staff.goto(web + '/login')
        staff.evaluate("(t)=>sessionStorage.setItem('roomToken',t)", os.environ['QA_STAFF_TOKEN'])
        staff.goto(web + '/promotions')
        expect(staff.get_by_role('alert')).to_contain_text('Cần quyền Admin')
        expect(staff.get_by_role('button', name='Thêm khuyến mãi')).to_have_count(0)
        print('PASS CRUD, fresh detail, auth expiry, Staff, list/detail/write network errors and retries')
    finally:
        if rid is not None:
            args = ['curl', '-sS', '-X', 'DELETE', '-H', 'Authorization: Bearer ' + token,
                    api + '/promotions/' + str(rid)]
            subprocess.run(args, check=True, stdout=subprocess.DEVNULL)
        browser.close()
