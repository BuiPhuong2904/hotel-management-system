"""Admin edit acceptance on a supplied environment. Restores original values via API.
QA_WEB_URL, QA_API_URL, QA_PASS, QA_STAFF_PASS required. Uses Playwright/Chromium and curl.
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


def curl(method, path, token, status=200, body=None):
    args = ['curl', '-sS', '--max-time', '8', '-w', chr(10) + '%{http_code}', '-X', method,
            '-H', 'Authorization: Bearer ' + token, api + path]
    if body is not None:
        args += ['-H', 'Content-Type: application/json', '--data-binary', json.dumps(body)]
    raw, http = subprocess.check_output(args, text=True).rsplit(chr(10), 1)
    result = json.loads(raw)
    assert int(http) == status, (http, result)
    return result.get('data')


def read(token):
    return {row['SettingKey']: row['SettingValue'] for row in curl('GET', '/settings', token)}


with sync_playwright() as p:
    browser = p.chromium.launch()
    context = browser.new_context()
    context.route('http://localhost:5000/api/v1/**',
                  lambda r: r.continue_(url=r.request.url.replace('http://localhost:5000/api/v1', api)))

    def login(user, password):
        page = context.new_page()
        page.goto(web + '/settings')
        page.get_by_placeholder('Nhập tên tài khoản hoặc email...').fill(user)
        page.get_by_placeholder('Nhập mật khẩu...').fill(password)
        page.get_by_role('button', name='Đăng nhập', exact=True).click()
        expect(page.locator('#setting-hotelName')).to_be_visible()
        return page, page.evaluate("sessionStorage.getItem('roomToken')")

    page, token = login('admin', os.environ['QA_PASS'])
    original = read(token)
    touched = set()
    writes = []
    page.on('request', lambda r: writes.append(r.url.split('/')[-1])
            if r.method == 'PUT' else None)
    save = page.get_by_role('button', name='Lưu thay đổi', exact=True)

    def fill(field, value):
        touched.add(fields[field])
        page.locator('#setting-' + field).fill(value)

    def save_and_wait():
        save.click()
        expect(page.get_by_role('status')).to_contain_text('Đã lưu')

    try:
        # Cancel must not issue any writes.
        fill('hotelName', 'Discard this change')
        page.get_by_role('button', name='Hủy thay đổi').click()
        expect(page.locator('#setting-hotelName')).to_have_value(original['HotelName'])
        assert writes == []
        values = dict(hotelName='Khách sạn QA 6.4', timezone='Asia/Singapore',
                      checkIn='13:25', checkOut='11:15', onlineDeposit='35',
                      earlyCheckInFee='20', lateCheckOutFee='15', thirdGuestFee='22',
                      foreignGuestMultiplier='2', vat='10')
        # Ensure each selected test value differs from the baseline.
        if original['HotelName'] == values['hotelName']:
            values['hotelName'] += ' updated'
        for field, value in values.items():
            fill(field, value)
        save_and_wait()
        expect(save).to_be_disabled()
        page.reload()
        expect(page.locator('#setting-hotelName')).to_have_value(values['hotelName'])
        stored = read(token)
        for field, value in values.items():
            expect(page.locator('#setting-' + field)).to_have_value(value)
            if field in percent:
                assert abs(float(stored[fields[field]]) - float(value) / 100) < 1e-10
            else:
                assert stored[fields[field]] == value
        print('PASS save/reload all 10 fields and percentage conversion', flush=True)
        # One field succeeds while another is rejected by the real backend.
        writes.clear()
        fill('hotelName', values['hotelName'] + ' partial')
        fill('timezone', 'Invalid/Nowhere')
        save_and_wait()
        expect(page.get_by_role('status')).to_contain_text('1/2')
        expect(page.get_by_role('alert')).to_contain_text('Múi giờ')
        stored = read(token)
        assert stored['HotelName'].endswith(' partial') and stored['HotelTimezone'] == values['timezone']
        writes.clear()
        fill('timezone', 'UTC')
        save_and_wait()
        assert writes == ['HotelTimezone'], writes
        assert read(token)['HotelTimezone'] == 'UTC'
        print('PASS partial save retains failed field and retries only unsaved key', flush=True)
        # Network abort must keep draft; database value must remain unchanged.
        before_vat = read(token)['VATRate']
        page.route('**/api/v1/settings/VATRate', lambda r: r.abort())
        fill('vat', '11')
        save_and_wait()
        expect(page.get_by_role('alert')).to_contain_text('Chưa xác nhận')
        expect(page.locator('#setting-vat')).to_have_value('11')
        assert read(token)['VATRate'] == before_vat
        page.unroute('**/api/v1/settings/VATRate')
        save_and_wait()
        assert read(token)['VATRate'] == '0.11'
        print('PASS network failure preserves draft and retry writes correct rate', flush=True)
        # Staff reads but cannot write either through the UI or API.
        staff, staff_token = login('letan1', os.environ['QA_STAFF_PASS'])
        expect(staff.get_by_role('button', name='Lưu thay đổi')).to_have_count(0)
        expect(staff.locator('#setting-hotelName')).to_have_attribute('readonly', '')
        curl('PUT', '/settings/VATRate', staff_token, 403, {'value': 0.99})
        assert read(token)['VATRate'] == '0.11'
        # Simulate token becoming invalid at the write, using a real backend 401.
        page.route('**/api/v1/settings/HotelName', lambda r: r.continue_(
            url=api + '/settings/HotelName',
            headers={**r.request.headers, 'authorization': 'Bearer invalid'}))
        fill('hotelName', 'Must not be saved')
        save.click()
        expect(page).to_have_url(web + '/login?redirect=/settings')
        assert read(token)['HotelName'].endswith(' partial')
        print('PASS Staff 403 and invalid-token PUT 401 with redirect', flush=True)
    finally:
        for key in touched:
            curl('PUT', '/settings/' + key, token, body={'value': original[key]})
        restored = read(token)
        for key, value in original.items():
            if key in ['HotelName', 'HotelTimezone', 'StandardCheckInTime', 'StandardCheckOutTime']:
                assert restored[key] == value
            else:
                assert float(restored[key]) == float(value)
        print('PASS restored original configuration values', flush=True)
        browser.close()
