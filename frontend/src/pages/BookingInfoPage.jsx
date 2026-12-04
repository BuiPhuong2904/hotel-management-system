import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FiArrowLeft,
  FiArrowRight,
  FiChevronDown,
  FiEdit3,
  FiFacebook,
  FiHome,
  FiInfo,
  FiInstagram,
  FiMail,
  FiMapPin,
  FiMessageCircle,
  FiMinus,
  FiPhone,
  FiPlus,
  FiSend,
  FiStar,
  FiTag,
  FiUser,
  FiX,
} from 'react-icons/fi';
import { FaHotel } from 'react-icons/fa';
import { Link, useNavigate } from 'react-router-dom';
import { logout as logoutSession } from '../services/authService';
import ToastNotification from '../components/ToastNotification';
import {
  formatDateForApi,
  getBookingSettings,
  parseUiDate,
} from '../services/customerPortalService';
import { getCustomerUser } from '../utils/auth';
import LanguageToggle from '../components/LanguageToggle';
import { useLanguage } from '../context/useLanguage';

const PHONE_PATTERN = /^\+?\d{9,15}$/;
const DEFAULT_RATES = {
  surchargeThirdGuestRate: 0.25,
  foreignerCoefficient: 1.5,
  minDepositRate: 0.3,
};
const round2 = (value) => Math.round(value * 100) / 100;

const policies = [
  'Quy chế lưu trú khách sạn',
  'Chính sách đặt cọc 30%',
  'Quy định phụ thu khách & Quốc tịch',
  'Bảo mật thông tin khách hàng',
];

function readPendingBooking() {
  const savedBooking = sessionStorage.getItem('pendingBooking');
  if (!savedBooking) return null;
  try {
    const booking = JSON.parse(savedBooking);
    const checkIn = parseUiDate(booking?.checkIn);
    const checkOut = parseUiDate(booking?.checkOut);
    if (
      !Array.isArray(booking?.rooms) ||
      booking.rooms.length === 0 ||
      booking.rooms.some((room) =>
        !Number.isInteger(Number(room?.roomId)) ||
        Number(room.roomId) < 1 ||
        !Number.isFinite(Number(room.price)) ||
        Number(room.price) <= 0
      ) ||
      !checkIn ||
      !checkOut ||
      checkOut <= checkIn
    ) return null;
    return {
      ...booking,
      rooms: booking.rooms.map((room) => ({
        ...room,
        roomId: Number(room.roomId),
        guestCount: Number(room.guestCount || room.guests || room.standardGuests || 1),
        hasForeigner: Boolean(room.hasForeigner),
        price: Number(room.price),
        standardGuests: Math.max(1, Number(room.standardGuests) || 1),
        maxGuests: Math.max(1, Number(room.maxGuests) || 3),
        typeName: room.typeName || 'Hạng phòng',
      })),
    };
  } catch (error) {
    console.error('Không thể đọc thông tin đặt phòng đã lưu.', error);
    return null;
  }
}

function getCustomer() {
  return getCustomerUser();
}

function getInitialContact() {
  const customer = getCustomer();
  return {
    name: customer?.FullName || customer?.fullName || customer?.name
      || customer?.Username || customer?.username || '',
    phone: customer?.phone || customer?.Phone || '',
    email: customer?.email || customer?.Email || '',
    note: '',
  };
}

function BookingInfoPage() {
  const { lang, t } = useLanguage();
  const formatPrice = (price) => `${Number(price || 0).toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN')} ${lang === 'en' ? 'VND' : 'VNĐ'}`;
  const [booking] = useState(readPendingBooking);
  const [rooms, setRooms] = useState(() => booking?.rooms || []);
  const [contact, setContact] = useState(getInitialContact);
  const [promoInput, setPromoInput] = useState('');
  const [rates, setRates] = useState(DEFAULT_RATES);
  const [toast, setToast] = useState(null);
  const [customer, setCustomer] = useState(getCustomer);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    getBookingSettings()
      .then((settings) => {
        const rows = Array.isArray(settings) ? settings : [];
        const readRate = (key, fallback, min, max) => {
          const value = Number(rows.find((row) => row.SettingKey === key)?.SettingValue);
          return Number.isFinite(value) && value >= min && value <= max ? value : fallback;
        };
        if (active) {
          setRates({
            surchargeThirdGuestRate: readRate('SurchargeThirdGuestRate', DEFAULT_RATES.surchargeThirdGuestRate, 0, 1),
            foreignerCoefficient: readRate('ForeignerCoefficient', DEFAULT_RATES.foreignerCoefficient, 1, 10),
            minDepositRate: readRate('MinDepositRateOnline', DEFAULT_RATES.minDepositRate, 0, 1),
          });
        }
      })
      .catch((error) => {
        console.error('Không thể tải quy định giá đặt phòng; dùng mức mặc định.', error);
      });
    return () => {
      active = false;
    };
  }, []);

  const nights = useMemo(() => {
    if (!booking) return 0;
    return Math.round(
      (Date.parse(formatDateForApi(booking.checkOut)) - Date.parse(formatDateForApi(booking.checkIn))) /
        86400000,
    );
  }, [booking]);

  const roomSubtotals = rooms.map((room) =>
    round2(
      Number(room.price) *
      nights *
      (1 + rates.surchargeThirdGuestRate * Math.max(0, room.guestCount - room.standardGuests)) *
      (room.hasForeigner ? rates.foreignerCoefficient : 1),
    ),
  );
  const subtotal = round2(roomSubtotals.reduce((sum, value) => sum + value, 0));
  const baseTotal = rooms.reduce((sum, room) => sum + Number(room.price) * nights, 0);
  const total = subtotal;
  const deposit = Math.ceil(round2(baseTotal * rates.minDepositRate));
  const remaining = total - deposit;
  const totalGuests = rooms.reduce((sum, room) => sum + Number(room.guestCount), 0);
  const customerName = customer?.FullName || customer?.fullName || customer?.name
    || customer?.Username || customer?.username || t('Khách hàng');
  const customerInitials = customerName.trim().split(/\s+/).slice(-2).map((part) => part[0]).join('').toLocaleUpperCase('vi');

  const updateRoom = (index, update) => {
    setRooms((current) => current.map((room, roomIndex) =>
      roomIndex === index ? { ...room, ...update } : room,
    ));
  };

  const logout = () => {
    // Thu hồi token ở backend và xóa phiên đăng nhập
    logoutSession();
    setCustomer(null);
    setMenuOpen(false);
    navigate('/');
  };

  const continueCheckout = () => {
    const guestName = contact.name.trim();
    const guestPhone = contact.phone.trim();
    const note = contact.note.trim();
    if (!guestName || guestName.length > 100) {
      setToast({ message: t('Họ tên người đặt không được để trống và tối đa 100 ký tự.'), type: 'error' });
      return;
    }
    if (!PHONE_PATTERN.test(guestPhone)) {
      setToast({ message: t('Số điện thoại phải có 9–15 chữ số, có thể bắt đầu bằng dấu +.'), type: 'error' });
      return;
    }
    if (note.length > 255) {
      setToast({ message: t('Ghi chú tối đa 255 ký tự.'), type: 'error' });
      return;
    }
    if (rooms.some((room) => !Number.isInteger(room.guestCount) || room.guestCount < 1 || room.guestCount > room.maxGuests)) {
      setToast({ message: t('Số khách mỗi phòng phải từ 1 đến sức chứa tối đa của phòng.'), type: 'error' });
      return;
    }
    const checkout = {
      rooms: rooms.map((room) => ({
        roomId: Number(room.roomId),
        number: room.number,
        typeId: room.typeId,
        typeName: room.typeName,
        price: Number(room.price),
        guestCount: Number(room.guestCount),
        hasForeigner: Boolean(room.hasForeigner),
        standardGuests: Number(room.standardGuests),
        maxGuests: Number(room.maxGuests),
      })),
      checkIn: booking.checkIn,
      checkOut: booking.checkOut,
      guestName,
      guestPhone,
      email: contact.email.trim(),
      note,
      promoCode: promoInput.trim().toUpperCase(),
      nights,
      roomSubtotals,
      estimatedTotal: subtotal,
      minDeposit: deposit,
    };
    sessionStorage.setItem('bookingCheckout', JSON.stringify(checkout));
    setToast({ message: t('Thông tin đặt phòng đã được lưu.'), type: 'success' });
    window.setTimeout(() => navigate('/booking-confirm'), 300);
  };

  return (
    <div className="min-h-screen w-full bg-[#F7FBFF] font-['Open_Sans',sans-serif] text-[#526575]">
      <header className="sticky top-0 z-40 h-20 border-b border-[#DCECF8] bg-white/95 shadow-[0_2px_5px_rgba(7,90,156,0.04)] backdrop-blur-xl">
        <div className="mx-auto flex h-full w-full max-w-360 items-center justify-between gap-4 px-8">
          <Link to="/" className="flex shrink-0 items-center gap-2 text-[#075A9C]" aria-label={t('Grand Hotel - Trang chủ')}>
            <FaHotel aria-hidden="true" className="h-5 w-5" />
            <span className="text-[20px] leading-normal font-bold">Grand Hotel</span>
          </Link>
          <nav aria-label={t('Điều hướng chính')} className="hidden items-center gap-8 lg:flex">
            <Link to="/" className="text-sm font-semibold text-[#526575]">{t('Trang chủ')}</Link>
            <Link to="/rooms" className="text-sm font-bold text-[#0D8BEA]">{t('Phòng nghỉ')}</Link>
            <Link to="/#facilities" className="text-sm font-semibold text-[#526575]">{t('Tiện ích')}</Link>
            <Link to="/#about" className="text-sm font-semibold text-[#526575]">{t('Về chúng tôi')}</Link>
            <Link to="/#contact" className="text-sm font-semibold text-[#526575]">{t('Liên hệ')}</Link>
          </nav>
          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
            <LanguageToggle />
            {customer ? (
              <div className="relative" ref={menuRef}>
                <button type="button" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)} className="inline-flex h-12 max-w-56 items-center gap-2.5 rounded-full border border-[#DCECF8] bg-white px-3.75 py-1.75 text-[14px] font-semibold text-[#075A9C] shadow-[0_1px_1px_rgba(0,0,0,0.05)]">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E8F5FF] text-xs font-bold text-[#075A9C]">{customerInitials}</span>
                  <span className="truncate">{customerName}</span>
                  <FiChevronDown aria-hidden="true" className="h-4 w-4 shrink-0" />
                </button>
                {menuOpen && (
                  <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-52 rounded-xl border border-[#DCECF8] bg-white p-1.5 shadow-xl">
                    <Link role="menuitem" to="/my-bookings" onClick={() => setMenuOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-semibold text-[#526575] hover:bg-[#F7FBFF]">{t('Lịch sử đặt phòng')}</Link>
                    <button type="button" role="menuitem" onClick={logout} className="w-full rounded-lg px-3 py-2 text-left text-sm font-semibold text-[#526575] hover:bg-[#F7FBFF]">{t('Đăng xuất')}</button>
                  </div>
                )}
              </div>
            ) : (
              <Link to="/login" className="inline-flex h-10 items-center justify-center rounded-lg border border-[#DCECF8] bg-[#F7FBFF] px-4 text-sm font-bold text-[#526575]">{t('Đăng nhập')}</Link>
            )}
            <Link to="/rooms" className="inline-flex h-10 items-center justify-center rounded-lg bg-[#0D8BEA] px-5 text-sm font-bold text-white">{t('Đặt phòng')}</Link>
          </div>
        </div>
      </header>

      <main className="border-t border-[#DCECF8] px-8 py-6">
        {!booking ? (
          <div className="mx-auto w-full max-w-344">
            <section className="rounded-2xl border border-[#DCECF8] bg-white p-8 text-center shadow-[0_1px_3px_rgba(13,139,234,0.04)]">
              <h1 className="text-[24px] font-bold text-[#075A9C]">{t('Chưa có thông tin phòng')}</h1>
              <p className="mt-2 text-[14px] text-[#526575]">{t('Vui lòng quay lại chọn phòng và ngày lưu trú trước khi tiếp tục đặt phòng.')}</p>
              <Link to="/rooms" className="mt-5 inline-flex h-11 items-center justify-center rounded-lg bg-[#0D8BEA] px-5 text-sm font-bold text-white">{t('Quay lại chọn phòng')}</Link>
            </section>
          </div>
        ) : (
        <div className="mx-auto w-full max-w-344">
          <div className="mb-6 flex flex-col gap-1.5 px-2">
            <nav aria-label={t('Đường dẫn')} className="flex items-center gap-1 text-[14px] leading-normal text-[#526575]">
              <Link to="/" className="hover:text-[#0D8BEA]">{t('Trang chủ')}</Link>
              <span>›</span>
              <Link to="/rooms" className="hover:text-[#0D8BEA]">{t('Phòng nghỉ')}</Link>
              <span>›</span>
              <span>{t('Kết quả tìm kiếm')}</span>
              <span>›</span>
              <span className="font-semibold text-[#075A9C]">{t('Thông tin đặt phòng')}</span>
            </nav>
            <h1 className="mt-2 text-[32px] leading-normal font-bold text-[#075A9C]">{t('Thông tin đặt phòng')}</h1>
            <p className="mt-1 text-[16px] leading-relaxed text-[#526575]">{t('Điền thông tin liên hệ người đặt, xác nhận số lượng khách từng phòng và áp dụng mã ưu đãi.')}</p>
          </div>

          <section aria-label={t('Tiến trình đặt phòng')} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#DCECF8] bg-white px-6 py-5 shadow-[0_1px_3px_rgba(13,139,234,0.04),0_1px_2px_rgba(13,139,234,0.02)]">
            {[
              { circle: '✓', title: t('BƯỚC 1 • HOÀN THÀNH'), label: t('Chọn phòng & Ngày nghỉ'), state: 'done' },
              { circle: '02', title: t('BƯỚC 2 • ĐANG THỰC HIỆN'), label: t('Thông tin Khách lưu trú'), state: 'active' },
              { circle: '03', title: t('BƯỚC 3'), label: t('Xác nhận & Đặt cọc 30%'), state: 'todo' },
              { circle: '04', title: t('BƯỚC 4'), label: t('Hoàn tất lưu trú & Nhận phòng'), state: 'todo' },
            ].map((step, index) => (
              <div key={step.title} className={`flex items-center ${index < 3 ? 'flex-1' : 'shrink-0'}`}>
                <div className="flex shrink-0 items-center gap-3">
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[14px] font-bold ${
                    step.state === 'done'
                      ? 'bg-[#2E8B57] text-white'
                      : step.state === 'active'
                        ? 'bg-[#0D8BEA] text-white shadow-[0_0_0_4px_#E8F5FF]'
                        : 'border border-[#E2E8F0] bg-[#F1F5F9] text-[#94A3B8]'
                  }`}>
                    {step.circle}
                  </span>
                  <div>
                    <p className={`text-[13px] leading-snug ${
                      step.state === 'done'
                        ? 'font-bold text-[#2E8B57]'
                        : step.state === 'active'
                          ? 'font-bold text-[#0D8BEA]'
                          : 'font-bold text-[#526575]'
                    }`}>
                      {step.title}
                    </p>
                    <p className="text-[13px] leading-snug text-[#526575]">{step.label}</p>
                  </div>
                </div>
                {index < 3 && (
                  <div
                    aria-hidden="true"
                    className={`mx-4 hidden h-0.5 min-w-6 flex-1 xl:block ${
                      index === 0 ? 'bg-[#2E8B57]' : 'bg-[#DCECF8]'
                    }`}
                  />
                )}
              </div>
            ))}
          </section>

          <div className="mt-6 grid items-start gap-7 lg:grid-cols-12">
            <div className="flex min-w-0 flex-col gap-6 lg:col-span-8">
              <section className="rounded-2xl border border-[#DCECF8] bg-white p-6.25 shadow-[0_1px_1px_rgba(0,0,0,0.05)]">
                <header className="flex items-center justify-between gap-3 border-b border-[#DCECF8] pb-4.25">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E8F5FF] text-[#075A9C]"><FiUser aria-hidden="true" className="h-4 w-4" /></span>
                    <h2 className="text-[18px] leading-normal font-bold text-[#075A9C]">{t('Thông tin người liên hệ đặt phòng')}</h2>
                  </div>
                  <span className="text-[12px] leading-normal text-[#D9534F]">{t('* Bắt buộc')}</span>
                </header>
                <div className="mt-5 flex items-center gap-2.5 rounded-lg border border-[#DCECF8] bg-[#E8F5FF] px-4 py-3 text-[12px] leading-normal text-[#075A9C]">
                  <FiInfo aria-hidden="true" className="h-3.75 w-3.75 shrink-0" />
                  {t('Mã phiếu đặt phòng và thông tin xác nhận sẽ được gửi qua số điện thoại và email dưới đây.')}
                </div>
                <div className="mt-5 grid gap-x-5 gap-y-5 sm:grid-cols-2">
                  {[
                    { key: 'name', label: t('Họ và tên người đại diện'), icon: FiUser, type: 'text' },
                    { key: 'phone', label: t('Số điện thoại liên hệ'), icon: FiPhone, type: 'tel' },
                    { key: 'email', label: t('Email nhận phiếu xác nhận'), icon: FiMail, type: 'email' },
                    { key: 'note', label: t('Ghi chú yêu cầu (Tùy chọn)'), icon: FiEdit3, type: 'text', placeholder: t('Căn phòng tầng cao, yên tĩnh...') },
                  ].map(({ key, label, icon: Icon, type, placeholder }) => (
                    <label key={key} className="flex flex-col gap-1.5 text-[14px] leading-normal font-bold text-[#075A9C]">
                      {label}
                      <span className="relative flex h-10 items-center rounded-lg border border-[#DCECF8] pl-3.75 pr-10.25 focus-within:border-[#0D8BEA]">
                        <Icon aria-hidden="true" className="absolute right-2.5 h-3.5 w-3.5 text-[#526575]" />
                        <input
                          type={type}
                          value={contact[key]}
                          placeholder={placeholder}
                          onChange={(event) => setContact((current) => ({ ...current, [key]: event.target.value }))}
                          className="h-full min-w-0 flex-1 border-0 bg-transparent text-[14px] leading-normal font-normal text-[#526575] outline-none placeholder:text-[#94A3B8]"
                        />
                      </span>
                    </label>
                  ))}
                </div>
              </section>

              <section className="rounded-2xl border border-[#DCECF8] bg-white p-6.25 shadow-[0_1px_1px_rgba(0,0,0,0.05)]">
                <header className="flex items-center gap-2.5 border-b border-[#DCECF8] pb-4.25">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E8F5FF] text-[#075A9C]"><FiHome aria-hidden="true" className="h-4 w-4" /></span>
                  <div>
                    <h2 className="text-[18px] leading-normal font-bold text-[#075A9C]">{t('Cấu hình khách lưu trú theo từng phòng')}</h2>
                    <p className="text-[14px] leading-normal text-[#526575]">{t('Chi tiết số khách & Quốc tịch từng phòng')}</p>
                  </div>
                </header>
                <div className="mt-5 space-y-4">
                  {rooms.map((room, index) => (
                    <article key={room.number} className="rounded-xl border border-[#DCECF8] bg-[#F7FBFF] p-5.25">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCECF8] pb-3">
                        <div className="flex items-center gap-2">
                          <span className="rounded-sm bg-[#0D8BEA] px-2.5 py-1 text-[14px] leading-normal font-bold text-white">{room.number}</span>
                          <div>
                            <p className="text-[14px] leading-normal font-bold text-[#075A9C]">{room.typeName}</p>
                            <p className="text-[12px] leading-normal text-[#526575]">{formatPrice(room.price)} {t('/ đêm')}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-[14px] leading-normal font-bold text-[#075A9C]">{formatPrice(roomSubtotals[index])}</p>
                          <p className="text-[12px] leading-normal text-[#526575]">{nights} {t('đêm')}{room.hasForeigner ? ` (${t('Đã nhân ×1.5')})` : ''}</p>
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#DCECF8] bg-white p-3.25">
                        <div className="flex items-center gap-3 text-[14px] leading-normal text-[#526575]">
                          <span>{t('Số lượng khách:')}</span>
                          <button type="button" aria-label={`Giảm khách phòng ${room.number}`} disabled={room.guestCount <= 1} onClick={() => updateRoom(index, { guestCount: Math.max(1, room.guestCount - 1) })} className="flex h-7 w-6.75 items-center justify-center rounded-sm border border-[#DCECF8] bg-white text-[16px] leading-6 text-[#526575] disabled:opacity-40"><FiMinus aria-hidden="true" className="h-3 w-3" /></button>
                          <strong className="min-w-15 text-center text-[14px] leading-normal text-[#526575]">{room.guestCount} {t('khách')}</strong>
                          <button type="button" aria-label={`Tăng khách phòng ${room.number}`} disabled={room.guestCount >= room.maxGuests} onClick={() => updateRoom(index, { guestCount: Math.min(room.maxGuests, room.guestCount + 1) })} className="flex h-7 w-6.75 items-center justify-center rounded-sm border border-[#DCECF8] bg-white text-[16px] leading-6 text-[#526575] disabled:opacity-40"><FiPlus aria-hidden="true" className="h-3 w-3" /></button>
                          <span>{t('(Tối đa {{count}} khách)', { count: room.maxGuests })}</span>
                        </div>
                        <label className="flex cursor-pointer items-center gap-2 text-[14px] leading-normal text-[#526575]">
                          <input type="checkbox" checked={room.hasForeigner} onChange={(event) => updateRoom(index, { hasForeigner: event.target.checked })} className="h-4 w-4 accent-[#0D8BEA]" />
                          {t('Phòng có khách nước ngoài (×1.5 đơn giá)')}
                        </label>
                      </div>
                    </article>
                  ))}
                </div>
                <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#DCECF8] bg-[#E8F5FF] px-4 py-3 text-[12px] leading-normal text-[#075A9C]">
                  <FiInfo aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                  {t('Thông tin CCCD / Hộ chiếu chi tiết của từng thành viên lưu trú sẽ được lễ tân đối chiếu và ghi nhận trực tiếp tại quầy khi làm thủ tục nhận phòng.')}
                </div>
              </section>

              <section className="rounded-2xl border border-[#DCECF8] bg-white p-6.25 shadow-[0_1px_1px_rgba(0,0,0,0.05)]">
                <header className="flex items-center gap-2.5 border-b border-[#DCECF8] pb-4.25">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E8F5FF] text-[#075A9C]"><FiTag aria-hidden="true" className="h-4 w-4" /></span>
                  <h2 className="text-[18px] leading-normal font-bold text-[#075A9C]">{t('Mã khuyến mãi & Ưu đãi')}</h2>
                </header>
                <div className="mt-5 flex gap-3">
                  <div className="relative h-11 flex-1">
                    <input
                      value={promoInput}
                      placeholder={t('Nhập mã khuyến mãi')}
                      onChange={(event) => setPromoInput(event.target.value.toUpperCase())}
                      className="h-full w-full rounded-lg border border-[#DCECF8] px-4.25 pr-28 text-[14px] leading-normal text-[#526575] outline-none focus:border-[#0D8BEA]"
                    />
                  </div>
                  <button type="button" onClick={() => setPromoInput((value) => value.trim().toUpperCase())} className="h-11 rounded-lg border border-[#DCECF8] px-5.25 text-[14px] leading-5 font-semibold text-[#526575] hover:bg-[#F7FBFF]">
                    {t('Đổi mã')}
                  </button>
                </div>
                <p className="mt-2 text-[12px] leading-normal text-[#526575]">{t('* Mã giảm giá sẽ được hệ thống xác thực và áp dụng khi xác nhận đặt phòng.')}</p>
              </section>
            </div>

            <aside className="lg:sticky lg:top-24 lg:col-span-4">
              <section className="rounded-2xl border border-[#DCECF8] bg-white p-5.25 shadow-[0_4px_6px_-1px_rgba(0,0,0,0.10),0_2px_4px_-2px_rgba(0,0,0,0.10)]">
                <header className="flex items-center justify-between gap-3 border-b border-[#DCECF8] pb-4.25">
                  <h2 className="text-[18px] leading-normal font-bold text-[#075A9C]">{t('Tóm tắt chi phí đặt phòng')}</h2>
                  <span className="rounded-full border border-[#DCECF8] bg-white px-2.5 py-1 text-[11px] leading-3.5 font-bold tracking-[0.44px] text-[#0D8BEA]">{rooms.length} {t('phòng')}</span>
                </header>
                <div className="mt-4 flex flex-col gap-2 rounded-lg border border-[#DCECF8] bg-[#F7FBFF] p-3.25 text-[14px] leading-normal text-[#526575]">
                  <p className="flex justify-between"><span>{t('Nhận phòng:')}</span><strong className="font-normal text-[#1E293B]">{booking.checkIn} (14:00)</strong></p>
                  <p className="flex justify-between"><span>{t('Trả phòng:')}</span><strong className="font-normal text-[#1E293B]">{booking.checkOut} (12:00)</strong></p>
                  <p className="mt-1 flex justify-between border-t border-[#DCECF8] pt-2.25"><span>{t('Thời gian lưu trú:')}</span><strong className="font-normal text-[#075A9C]">{nights} {t('đêm')} - {totalGuests} {t('khách')}</strong></p>
                </div>
                <div className="mt-4 space-y-3">
                  {rooms.map((room, index) => (
                    <div key={room.number} className="text-[14px] leading-normal">
                      <div className="flex justify-between gap-3">
                        <p className="font-normal text-[#1E293B]">{t('Phòng {{number}}', { number: room.number })} ({t(room.typeId === 'A' ? 'Loại A' : room.typeId === 'B' ? 'Loại B' : 'Loại C')} - {room.guestCount} {t('khách')})</p>
                        <strong className="font-bold text-[#526575]">{formatPrice(roomSubtotals[index])}</strong>
                      </div>
                      <p className="mt-1 text-[12px] leading-normal text-[#526575]">
                        {room.hasForeigner ? t('Có khách nước ngoài ×1.5 ({{count}} đêm)', { count: nights }) : t('Đơn giá {{price}} × {{count}} đêm', { price: formatPrice(room.price), count: nights })}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="mt-4 space-y-2 border-t border-[#DCECF8] pt-2.75 text-[14px] leading-normal">
                  <div className="flex justify-between text-[#1E293B]"><span>{t('Tạm tính tiền phòng:')}</span><strong className="text-[#526575]">{formatPrice(subtotal)}</strong></div>
                  <div className="flex items-center justify-between border-t border-[#DCECF8] pt-2.75">
                    <span className="font-semibold text-[#1E293B]">{t('TỔNG CHI PHÍ DỰ KIẾN:')}</span>
                    <strong className="text-[18px] text-[#075A9C]">{formatPrice(total)}</strong>
                  </div>
                </div>
                <div className="mt-4 rounded-xl border border-[#DCECF8] bg-[#F7FBFF] p-4.25">
                  <div className="flex items-center justify-between gap-3 border-b border-[#DCECF8] pb-4">
                    <span className="text-[14px] leading-normal font-bold text-[#075A9C]">{t('TIỀN CỌC TỐI THIỂU ({{count}}%):', { count: Math.round(rates.minDepositRate * 100) })}</span>
                    <strong className="text-[24px] leading-normal text-[#075A9C]">{formatPrice(deposit)}</strong>
                  </div>
                  <div className="mt-2 flex justify-between gap-3 pt-2 text-[14px] leading-normal text-[#1E293B]">
                    <span>{t('Còn lại thanh toán tại quầy:')}</span>
                    <strong className="text-[16px] leading-normal text-[#0D8BEA]">{formatPrice(remaining)}</strong>
                  </div>
                </div>
                <button type="button" onClick={continueCheckout} className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0D8BEA] px-4 py-3.5 text-[14px] leading-normal font-bold text-white shadow-[0_4px_6px_-1px_rgba(0,0,0,0.10),0_2px_4px_-2px_rgba(0,0,0,0.10)]">
                  {t('Tiếp tục xác nhận & Đặt cọc')} <FiArrowRight aria-hidden="true" className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => navigate('/rooms')} className="mt-2.5 flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[#DCECF8] bg-[#F7FBFF] px-4.25 py-2.75 text-[14px] leading-normal font-bold text-[#526575]">
                  <FiArrowLeft aria-hidden="true" className="h-4 w-4" />{t('Quay lại chọn phòng')}
                </button>
              </section>
            </aside>
          </div>
        </div>
        )}
      </main>

      <footer className="border-t border-[#DCECF8] bg-white px-8 py-8">
        <div className="mx-auto max-w-344">
          <div className="grid grid-cols-1 gap-8 border-b border-[#DCECF8] pb-6 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex flex-col items-start gap-4">
              <Link to="/" className="flex items-center gap-2 text-[#075A9C]"><FaHotel aria-hidden="true" className="h-5 w-5" /><span className="text-xl font-bold">Grand Hotel</span></Link>
              <p className="max-w-[320px] text-xs leading-normal text-[#526575]">{t('Hệ thống nghỉ dưỡng cao cấp chuẩn mực quốc tế, mang lại trải nghiệm lưu trú sang trọng, chu đáo và thư thái cho quý khách.')}</p>
              <div className="flex gap-3 text-[#075A9C]">
                <a href="/#contact" aria-label="Facebook" className="flex h-6 w-6 items-center justify-center rounded-full border border-[#DCECF8]"><FiFacebook aria-hidden="true" /></a>
                <a href="/#contact" aria-label="Instagram" className="flex h-6 w-6 items-center justify-center rounded-full border border-[#DCECF8]"><FiInstagram aria-hidden="true" /></a>
                <a href="/#contact" aria-label="Liên hệ" className="flex h-6 w-6 items-center justify-center rounded-full border border-[#DCECF8]"><FiMessageCircle aria-hidden="true" /></a>
              </div>
            </div>
            <div>
              <h2 className="mb-2 text-sm font-bold text-[#075A9C]">{t('KHÁM PHÁ')}</h2>
              <ul className="flex flex-col gap-2 text-sm text-[#526575]"><li><Link to="/rooms">{t('Danh sách hạng phòng')}</Link></li><li><Link to="/#facilities">{t('Dịch vụ & Tiện ích')}</Link></li><li>{t('Ưu đãi đặc biệt')}</li><li>{t('Hỗ trợ check-in')}</li></ul>
            </div>
            <div>
              <h2 className="mb-2 text-sm font-bold text-[#075A9C]">{t('CHÍNH SÁCH & QUY ĐỊNH')}</h2>
              <ul className="flex flex-col gap-1.5 text-sm text-[#526575]">{policies.map((policy) => <li key={policy}>{t(policy)}</li>)}</ul>
            </div>
            <div className="flex flex-col items-start gap-2">
              <h2 className="mb-1 text-sm font-bold text-[#075A9C]">{t('LIÊN HỆ')}</h2>
              <p className="flex items-start gap-1 text-sm text-[#526575]"><FiMapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />120 Đại Lộ Hoàng Gia, TP. Hồ Chí Minh</p>
              <p className="text-sm text-[#526575]">+84 (0) 28 3822 8888</p>
              <p className="text-sm text-[#526575]">booking@grandhotel.vn</p>
            </div>
          </div>
          <div className="flex flex-col justify-between gap-3 pt-6 text-xs text-[#526575] sm:flex-row sm:items-center"><p>{t('© 2026 Grand Hotel Group. Bảo lưu mọi quyền.')}</p><div className="flex gap-4"><span>{t('Điều khoản')}</span><span>{t('Bảo mật')}</span><span>{t('Quy chế')}</span></div></div>
        </div>
      </footer>

      <FloatingAiChatbot />
      <ToastNotification message={toast?.message} type={toast?.type} />
    </div>
  );
}

function FloatingAiChatbot() {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [greetingDismissed, setGreetingDismissed] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([{ id: 0, sender: 'bot', text: 'Dạ em chào quý khách! Em có thể hỗ trợ tìm phòng, kiểm tra giá hoặc tư vấn quy định lưu trú.' }]);

  const sendText = (text) => {
    const message = text.trim();
    if (!message) return;
    setMessages((current) => [...current, { id: current.length, sender: 'user', text: message }, { id: current.length + 1, sender: 'bot', text: 'Mỗi phòng phục vụ tối đa 3 khách. Giá phòng được tính theo số đêm, phụ thu khách thứ 3 và khách nước ngoài.' }]);
    setInput('');
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end sm:right-8" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
      {open && (
        <section aria-label={t('Trợ lý AI Grand Hotel')} className="mb-4 flex h-130 w-95 max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-[#DCECF8] bg-white shadow-2xl">
          <header className="flex items-center gap-3 bg-linear-to-r from-[#0D8BEA] to-[#075A9C] p-4 text-white">
            <img src="/images/chatbot-mascot.png" alt="" className="h-10 w-10 rounded-full bg-white object-contain" />
            <div className="min-w-0 flex-1"><h2 className="text-sm font-bold">{t('Trợ lý AI Grand Hotel')}</h2><p className="text-[11px] text-blue-50">{t('● Trực tuyến • Hỗ trợ 24/7')}</p></div>
            <button type="button" aria-label={t('Đóng cửa sổ chat')} onClick={() => setOpen(false)} className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/15"><FiX aria-hidden="true" className="h-5 w-5" /></button>
          </header>
          <div role="log" aria-live="polite" className="flex-1 space-y-3 overflow-y-auto bg-[#F7FBFF] p-4">
            {messages.map((message) => <div key={message.id} className={`flex ${message.sender === 'user' ? 'justify-end' : 'justify-start'}`}><p className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${message.sender === 'user' ? 'bg-[#0D8BEA] text-white' : 'border border-[#DCECF8] bg-white text-[#526575]'}`}>{message.sender === 'bot' ? t(message.text) : message.text}</p></div>)}
          </div>
          <form onSubmit={(event) => { event.preventDefault(); sendText(input); }} className="flex items-center gap-2 border-t border-[#DCECF8] bg-white p-3">
            <input aria-label={t('Nhập tin nhắn')} value={input} onChange={(event) => setInput(event.target.value)} placeholder={t('Nhập câu hỏi của bạn...')} className="h-10 min-w-0 flex-1 rounded-lg border border-[#DCECF8] px-3 text-sm outline-none focus:border-[#0D8BEA]" />
            <button type="submit" aria-label={t('Gửi tin nhắn')} disabled={!input.trim()} className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0D8BEA] text-white disabled:opacity-50"><FiSend aria-hidden="true" /></button>
          </form>
        </section>
      )}
      {!open && hovered && !greetingDismissed && (
        <section className="relative mb-4 w-75 rounded-2xl border border-[#DCECF8] bg-white p-4 shadow-xl">
          <button type="button" aria-label={t('Ẩn thẻ chào')} onClick={() => setGreetingDismissed(true)} className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full text-[#526575] hover:bg-[#F7FBFF]"><FiX aria-hidden="true" className="h-4 w-4" /></button>
          <div className="mb-3 flex items-center gap-2 pr-5"><FiStar aria-hidden="true" className="h-4 w-4 text-[#0D8BEA]" /><span className="text-[11px] font-bold text-[#075A9C]">{t('TRỢ LÝ AI GRAND HOTEL')}</span></div>
          <p className="mb-3 text-xs leading-relaxed text-[#526575]">{t('Dạ em chào quý khách! Em có thể giúp quý khách tìm phòng ưng ý, kiểm tra giá tốt nhất hoặc tư vấn dịch vụ tiện ích ngay nhé!')}</p>
          <div className="flex flex-wrap gap-2">{['Giá phòng các hạng', 'Gợi ý phòng cho 4 khách', 'Quy định phụ thu & đặt cọc'].map((suggestion) => <button key={suggestion} type="button" onClick={() => { setOpen(true); setHovered(false); sendText(suggestion); }} className="rounded-full border border-[#DCECF8] bg-[#F7FBFF] px-2.5 py-1 text-[11px] font-semibold text-[#075A9C]">{t(suggestion)}</button>)}</div>
        </section>
      )}
      {!open && hovered && <span className="absolute right-full top-1/2 mr-3 -translate-y-1/2 whitespace-nowrap rounded-full bg-slate-900/90 px-3.5 py-1.5 text-xs font-medium text-white shadow-lg">{t('Bấm để chat với Trợ lý Grand Hotel')}</span>}
      {!open && <button type="button" aria-label={t('Mở Trợ lý AI Grand Hotel')} onClick={() => setOpen(true)} className="chatbot-trigger relative flex h-24 w-24 items-center justify-center bg-transparent"><span aria-hidden="true" className="chatbot-sparkle chatbot-sparkle-one">✦</span><span aria-hidden="true" className="chatbot-sparkle chatbot-sparkle-two">✦</span><span aria-hidden="true" className="chatbot-sparkle chatbot-sparkle-three">✦</span><span aria-hidden="true" className="chatbot-antenna-glow" /><img src="/images/chatbot-mascot.png" alt={t('Linh vật robot Grand Hotel')} className="chatbot-mascot h-24 w-24 object-contain drop-shadow-xl" /><span aria-hidden="true" className="chatbot-online-indicator" /></button>}
    </div>
  );
}

export default BookingInfoPage;
