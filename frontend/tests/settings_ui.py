"""Read-only acceptance. Set QA_WEB_URL, QA_API_URL, QA_PASS, QA_STAFF_PASS.
Requires Python Playwright, Chromium and curl.
"""
import json
import os
import subprocess
from playwright.sync_api import expect, sync_playwright

web = os.environ['QA_WEB_URL']
api = os.environ['QA_API_URL']
fields = dict(hotelName='HotelName', timezone='HotelTimezone', checkIn='StandardCheckInTime',
              checkOut='StandardCheckOutTime', onlineDeposit='MinDepositRateOnline',
              earlyCheckInFee='EarlyCheckInSurchargeRate', lateCheckOutFee='LateCheckOutSurchargeRate',
              thirdGuestFee='SurchargeThirdGuestRate', foreignGuestMultiplier='ForeignerCoefficient', vat='VATRate')
percent = ['onlineDeposit', 'earlyCheckInFee', 'lateCheckOutFee', 'thirdGuestFee', 'vat']


def read(token):
    raw = subprocess.check_output(['curl', '-fsS', '--max-time', '8', '-H',
                                   'Authorization: Bearer ' + token, api + '/settings'], text=True)
    return {row['SettingKey']: row['SettingValue'] for row in json.loads(raw)['data']}


with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    for username, password in [('admin', os.environ['QA_PASS']), ('letan1', os.environ['QA_STAFF_PASS'])]:
        context = browser.new_context()
        page = context.new_page()
        writes = []
        page.on('request', lambda r: writes.append(r.method) if r.url.startswith(api + '/settings')
                and r.method != 'GET' else None)
        page.goto(web + '/settings')
        expect(page).to_have_url(web + '/login?redirect=/settings')
        page.get_by_placeholder('Nhập tên tài khoản hoặc email...').fill(username)
        page.get_by_placeholder('Nhập mật khẩu...').fill(password)
        page.get_by_role('button', name='Đăng nhập', exact=True).click()
        refresh = page.get_by_role('button', name='Tải lại cấu hình')
        expect(refresh).to_be_visible()
        token = page.evaluate("sessionStorage.getItem('roomToken')")
        expected = read(token)
        for field, key in fields.items():
            node = page.locator('#setting-' + field)
            if field in percent:
                assert float(node.input_value()) == round(float(expected[key]) * 100, 8)
            else:
                expect(node).to_have_value(expected[key])
            if username == 'admin':
                expect(node).to_be_editable()
            else:
                expect(node).to_have_attribute('readonly', '')
        refresh.click()
        expect(refresh).to_be_visible()
        assert read(token) == expected
        page.route('**/api/v1/settings', lambda route: route.abort())
        refresh.click()
        expect(page.get_by_role('alert')).to_contain_text('Không tải được cấu hình')
        page.unroute('**/api/v1/settings')
        page.get_by_role('button', name='Thử lại').click()
        expect(refresh).to_be_visible()
        for field in ['hotelName', 'timezone', 'checkIn', 'checkOut']:
            expect(page.locator('#setting-' + field)).to_have_value(expected[fields[field]])
        page.evaluate("sessionStorage.setItem('roomToken','invalid')")
        page.reload()
        expect(page).to_have_url(web + '/login?redirect=/settings')
        assert not writes
        print('PASS', username, '10 fields, read-only, refresh, network retry, invalid token, zero writes')
        context.close()
    browser.close()
