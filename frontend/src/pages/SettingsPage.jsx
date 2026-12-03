import { useEffect, useState } from 'react';
import {
  FiCalendar,
  FiCheck,
  FiChevronDown,
  FiClock,
  FiFileText,
  FiGlobe,
  FiHome,
  FiLogIn,
  FiLogOut,
  FiPercent,
  FiRefreshCw,
  FiSettings,
} from 'react-icons/fi';

import { getSettingsAPI, updateSettingAPI } from '../services/settingService';
import { useSession } from '../utils/auth';

function FormGroup({
  id,
  label,
  value,
  helpText,
  icon: Icon,
  suffix,
  readOnly, disabled, onChange, error, type = 'text', min, max, step, maxLength,
  options,
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-bold text-[#075A9C]">
        {label}
      </label>
      <div className="relative flex h-10 min-w-0 items-center rounded-lg border border-[#DCECF8] bg-white focus-within:border-[#0D8BEA]">
        {Icon && (
          <Icon
            aria-hidden="true"
            className="pointer-events-none absolute left-3 h-4 w-4 shrink-0 text-[#526575]"
          />
        )}
        {options ? (
          <>
            <select
              id={id}
              value={value}
              disabled={disabled || readOnly}
              onChange={onChange}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? id + '-error' : undefined}
              className={`h-full min-w-0 flex-1 appearance-none rounded-lg bg-transparent py-2 text-sm text-[#526575] outline-none ${
                Icon ? 'pl-9' : 'pl-3'
              } pr-9`}
            >
              {options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <FiChevronDown
              aria-hidden="true"
              className="pointer-events-none absolute right-3 h-4 w-4 text-[#526575]"
            />
          </>
        ) : (
          <>
            <input id={id} type={type} value={value} readOnly={readOnly} disabled={disabled}
              onChange={onChange} required min={min} max={max} step={step} maxLength={maxLength}
              aria-invalid={Boolean(error)} aria-describedby={error ? id + '-error' : undefined}
              className={`h-full min-w-0 flex-1 rounded-lg bg-transparent py-2 text-sm text-[#526575] outline-none ${
                Icon ? 'pl-9' : 'pl-3'
              } ${suffix ? 'pr-2' : 'pr-3'}`}
            />
            {suffix && (
              <span className="shrink-0 pr-3 text-xs text-[#526575]">
                {suffix}
              </span>
            )}
          </>
        )}
      </div>
      {error && <p id={id + '-error'} role="alert" className="text-sm text-[#D9534F]">{error}</p>}
      {helpText && (
        <p className="text-xs leading-4 text-[#64748B]">{helpText}</p>
      )}
    </div>
  );
}

function CardHeader({ icon: Icon, title, subtitle }) {
  return (
    <div className="flex items-center gap-3 border-b border-[#DCECF8] pb-4">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E8F5FF] text-[#0D8BEA]">
        <Icon aria-hidden="true" className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <h2 className="text-base font-bold text-[#075A9C]">{title}</h2>
        <p className="text-xs text-[#64748B]">{subtitle}</p>
      </div>
    </div>
  );
}

function SettingsCard({ children, icon, title, subtitle }) {
  return (
    <section className="flex min-w-0 flex-col gap-5 rounded-xl border border-[#DCECF8] bg-white p-5 shadow-[0_1px_1px_rgba(0,0,0,0.05)] sm:p-6">
      <CardHeader icon={icon} title={title} subtitle={subtitle} />
      {children}
    </section>
  );
}

function SettingsPage() {
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [result, setResult] = useState(null);
  const [state, setState] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const session = useSession();

  useEffect(() => {
    if (!session) return;
    const controller = new AbortController();
    getSettingsAPI(controller.signal).then((data) => {
      if (controller.signal.aborted) return;
      setResult(data);
      setDraft(data.settings);
      setErrors({});
      setMessage('');
      setState('ready');
    }).catch((error) => {
      if (controller.signal.aborted) return;
      setState(error.response?.status === 403 ? 'forbidden' : 'error');
    });
    return () => controller.abort();
  }, [session, attempt]);

  function reload() {
    setState('loading');
    setAttempt((value) => value + 1);
  }

  function resetChanges() {
    setDraft(result.settings);
    setErrors({});
    setMessage('');
  }

  const admin = session?.user.Role === 'Admin';
  const dirty = result && draft && Object.keys(draft).some((key) => draft[key] !== result.settings[key]);

  async function save(event) {
    event.preventDefault();
    if (!admin || saving || !dirty) return;
    const changes = Object.entries(draft).filter(([key, value]) => value !== result.settings[key]);
    setSaving(true);
    setErrors({});
    setMessage('');
    let savedCount = 0;
    const failures = {};
    try {
      for (const [key, value] of changes) {
        try {
          const saved = await updateSettingAPI(key, value);
          setResult((current) => ({
            settings: { ...current.settings, [key]: saved.value },
            updatedAt: saved.updatedAt,
          }));
          setDraft((current) => ({ ...current, [key]: saved.value }));
          savedCount += 1;
        } catch (error) {
          if (error.response?.status === 401) {
            return;
          }
          if (error.response?.status === 403) {
            setState('forbidden');
            return;
          }
          failures[key] = error.response?.data?.message || 'Chưa xác nhận được kết quả lưu. Vui lòng thử lại hoặc tải lại.';
        }
      }
      setErrors(failures);
      setMessage(Object.keys(failures).length
        ? `Đã lưu ${savedCount}/${changes.length} mục. Kiểm tra các mục báo lỗi rồi lưu lại.`
        : `Đã lưu ${savedCount} mục cấu hình.`);
    } finally {
      setSaving(false);
    }
  }

  const settings = result?.settings || {};
  const updatedAt = result?.updatedAt || null;

  const field = (key, props) => (
    <FormGroup
      key={key}
      id={`setting-${key}`}
      value={draft?.[key] ?? ''}
      readOnly={!admin || state !== 'ready'}
      disabled={saving || state !== 'ready'}
      error={errors[key]}
      onChange={(event) => {
        const value = event.target.value;
        setDraft((current) => ({ ...(current || {}), [key]: value }));
        setErrors((current) => ({ ...current, [key]: '' }));
        setMessage('');
      }}
      type={['checkIn', 'checkOut'].includes(key) ? 'time' : props.suffix === '%' || key === 'foreignGuestMultiplier' ? 'number' : 'text'}
      min={['checkIn', 'checkOut', 'hotelName', 'timezone'].includes(key) ? undefined : key === 'foreignGuestMultiplier' ? 1 : 0}
      max={['checkIn', 'checkOut', 'hotelName', 'timezone'].includes(key) ? undefined : key === 'foreignGuestMultiplier' ? 10 : 100}
      step={props.suffix === '%' || key === 'foreignGuestMultiplier' ? 'any' : undefined}
      maxLength={100}
      {...props}
      options={props.options?.some((option) => option.value === (draft?.[key] ?? ''))
        ? props.options
        : props.options
          ? [...props.options, {
            value: draft?.[key] ?? '',
            label: key === 'vat' ? `${draft?.[key] ?? ''}%` : draft?.[key] ?? '',
          }]
          : undefined}
    />
  );

  return (
    <form onSubmit={save}
      className="flex w-full min-w-0 flex-1 flex-col gap-6"
    >
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-lg font-bold text-[#075A9C]">
          Quản lý các tham số vận hành toàn hệ thống
        </h1>
        <div className="flex flex-wrap items-center justify-end gap-3">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded bg-[#F7FBFF] px-2 py-1 text-xs text-[#64748B]">
            <FiClock aria-hidden="true" className="h-3.5 w-3.5" />
            {updatedAt ? `Lần cập nhật cuối: ${new Intl.DateTimeFormat('vi-VN', {
              dateStyle: 'short', timeStyle: 'short', timeZone: settings.timezone,
            }).format(updatedAt)}` : 'Chưa có thời gian cập nhật'}
          </span>
          {admin && <>
            <button
              type="button"
              disabled={saving || !dirty}
              onClick={resetChanges}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#0D8BEA] bg-white px-4 text-sm font-bold text-[#0D8BEA] hover:bg-[#F7FBFF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D8BEA] disabled:opacity-50"
            >
              <FiRefreshCw aria-hidden="true" className="h-4 w-4" />
              Hủy thay đổi
            </button>
            <button
              type="submit"
              disabled={saving || !dirty}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#0D8BEA] px-4 text-sm font-bold text-white shadow-[0_1px_1px_rgba(0,0,0,0.05)] hover:bg-[#0878CB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D8BEA] disabled:opacity-50"
            >
              <FiCheck aria-hidden="true" className="h-4 w-4" />
              {saving ? 'Đang lưu…' : 'Lưu thay đổi'}
            </button>
          </>}
        </div>
      </header>

      {state === 'loading' && <p role="status" className="text-sm text-[#526575]">Đang tải cấu hình…</p>}
      {state === 'forbidden' && <p role="alert" className="text-sm text-[#D9534F]">Tài khoản không có quyền đọc cấu hình. <a href="/login?redirect=/settings">Đăng nhập lại</a></p>}
      {state === 'error' && <p role="alert" className="text-sm text-[#D9534F]">Không tải được cấu hình khách sạn. <button type="button" onClick={reload}>Thử lại</button></p>}
      {message && <p role="status" className="rounded-lg border border-[#DCECF8] bg-[#F7FBFF] px-3 py-2 text-sm text-[#526575]">{message}</p>}
      <div className="flex min-w-0 flex-col gap-6">
        <SettingsCard
          icon={FiSettings}
          title="1. Quy định chung"
          subtitle="Thông tin nhận diện cơ sở lưu trú và mốc thời gian quy chuẩn"
        >
          <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6">
            {field('hotelName', {
              label: 'Tên cơ sở khách sạn',
              icon: FiHome,
              helpText:
                'Tên hiển thị trên hóa đơn, phiếu xác nhận và cổng đặt phòng',
            })}
            {field('timezone', {
              label: 'Múi giờ vận hành',
              icon: FiGlobe,
              options: [
                { value: 'Asia/Ho_Chi_Minh', label: 'GMT+7 (Hà Nội, Bằng Cốc)' },
                { value: 'Asia/Singapore', label: 'GMT+8 (Singapore)' },
                { value: 'UTC', label: 'UTC' },
              ],
              helpText:
                'Áp dụng cho việc tính toán ca trực và tự động chốt ngày',
            })}
          </div>
        </SettingsCard>

        <SettingsCard
          icon={FiCalendar}
          title="2. Quy định Đặt phòng & Lưu trú"
          subtitle="Khung giờ giao nhận phòng và các tỷ lệ đặt cọc, tính phụ thu ngoài giờ"
        >
          <div className="grid min-w-0 grid-cols-1 gap-x-4 gap-y-5 md:grid-cols-3">
            {field('checkIn', {
              label: 'Giờ nhận phòng tiêu chuẩn',
              icon: FiLogIn,
              helpText: 'Thời gian chính thức giao buồng cho khách',
            })}
            {field('checkOut', {
              label: 'Giờ trả phòng tiêu chuẩn',
              icon: FiLogOut,
              helpText: 'Thời gian kiểm phòng và xuất hóa đơn',
            })}
            {field('onlineDeposit', {
              label: 'Tỷ lệ cọc trực tuyến tối thiểu',
              suffix: '%',
              helpText: 'Yêu cầu giữ phòng qua cổng trực tuyến',
            })}
            {field('earlyCheckInFee', {
              label: 'Tỷ lệ phụ thu nhận phòng sớm',
              suffix: '%',
              helpText: 'Áp dụng khi nhận phòng từ 06:00 đến 12:00',
            })}
            {field('lateCheckOutFee', {
              label: 'Tỷ lệ phụ thu trả phòng trễ',
              suffix: '%',
              helpText: 'Áp dụng khi trả phòng từ 12:00 đến 18:00',
            })}
          </div>
        </SettingsCard>

        <SettingsCard
          icon={FiFileText}
          title="3. Cấu hình Phụ thu Khách & Thuế"
          subtitle="Phụ thu định mức lưu trú thực tế, hệ số ngoại quốc và cấu hình chính sách thuế VAT"
        >
          <div className="grid min-w-0 grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2 sm:gap-x-6">
            {field('thirdGuestFee', {
              label: 'Tỷ lệ phụ thu khách thứ 3',
              suffix: '%',
              helpText:
                'Phụ thu người lớn thứ 3 phát sinh vượt định mức phòng standard (2 người)',
            })}
            {field('foreignGuestMultiplier', {
              label: 'Hệ số phụ thu khách nước ngoài',
              suffix: 'hệ số',
              helpText:
                'Áp dụng nhận đơn giá gốc (Hỗ trợ thủ tục đăng ký tạm trú quốc tế)',
            })}
            {field('vat', {
              label: 'Cấu hình Thuế GTGT (VAT) mặc định',
              icon: FiPercent,
              options: [
                { value: '8', label: '8% (Theo nghị định giảm thuế)' },
                { value: '10', label: '10% (Thuế suất tiêu chuẩn)' },
                { value: '5', label: '5%' },
              ],
              helpText: 'Thuế suất tính trên hóa đơn điện tử VAT xuất cho khách',
            })}
          </div>
        </SettingsCard>
      </div>
    </form>
  );
}

export default SettingsPage;
