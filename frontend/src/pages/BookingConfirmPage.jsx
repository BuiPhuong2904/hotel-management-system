import { useEffect, useRef, useState } from 'react';
import {
  FiArrowLeft,
  FiArrowRight,
  FiChevronDown,
  FiCreditCard,
  FiFacebook,
  FiFileText,
  FiInstagram,
  FiLogOut,
  FiMapPin,
  FiMessageCircle,
  FiPhone,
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
import { createOnlineBooking, formatDateForApi } from '../services/customerPortalService';
import { getCustomerUser } from '../utils/auth';
import LanguageToggle from '../components/LanguageToggle';
import { useLanguage } from '../context/useLanguage';

const policies = [
  'Quy chế lưu trú khách sạn',
  'Chính sách đặt cọc 30%',
  'Quy định phụ thu khách & Quốc tịch',
  'Bảo mật thông tin khách hàng',
];

function readCheckout() {
  const value = sessionStorage.getItem('bookingCheckout');
  if (!value) return null;
  try {
    const checkout = JSON.parse(value);
    let validDates = false;
    try {
      formatDateForApi(checkout?.checkIn);
      formatDateForApi(checkout?.checkOut);
      validDates = true;
    } catch {
      validDates = false;
    }
    if (
      !Array.isArray(checkout?.rooms) ||
      checkout.rooms.length === 0 ||
      checkout.rooms.some((room) =>
        !Number.isInteger(Number(room?.roomId)) ||
        Number(room.roomId) < 1 ||
        !Number.isInteger(Number(room.maxGuests)) ||
        Number(room.maxGuests) < 1 ||
        !Number.isInteger(Number(room.guestCount)) ||
        Number(room.guestCount) < 1 ||
        Number(room.guestCount) > Number(room.maxGuests)
      ) ||
      !validDates ||
      !checkout.guestName?.trim() ||
      !checkout.guestPhone?.trim()
    ) return null;
    return checkout;
  } catch (error) {
    console.error('Không thể đọc dữ liệu bookingCheckout.', error);
    return null;
  }
}

function getCustomer() {
  return getCustomerUser();
}

function BookingConfirmPage() {
  const { lang, t } = useLanguage();
  const formatPrice = (price) => `${Number(price || 0).toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN')} ${lang === 'en' ? 'VND' : 'VNĐ'}`;
  const [checkout] = useState(readCheckout);
  const [customer, setCustomer] = useState(getCustomer);
  const [menuOpen, setMenuOpen] = useState(false);
  const [paymentOption, setPaymentOption] = useState('deposit');
  const [paymentMethod, setPaymentMethod] = useState('vietqr');
  const [toast, setToast] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [authRequired, setAuthRequired] = useState(false);
  const menuRef = useRef(null);
  const navigate = useNavigate();

  const rooms = checkout?.rooms || [];
  const nights = Number(checkout?.nights || 0);
  const roomSubtotals = Array.isArray(checkout?.roomSubtotals)
    ? checkout.roomSubtotals
    : rooms.map((room) => Number(room.price) * nights);
  const subtotal = Number(checkout?.estimatedTotal ?? roomSubtotals.reduce((sum, value) => sum + Number(value), 0));
  const total = subtotal;
  const deposit = Number(checkout?.minDeposit ?? 0);
  const remaining = total - deposit;
  const paidAmount = paymentOption === 'deposit' ? deposit : total;
  const remainingAtCounter = paymentOption === 'deposit' ? remaining : 0;
  const customerName = customer?.FullName || customer?.fullName || customer?.name
    || customer?.Username || customer?.username || checkout?.guestName || '';
  const customerInitials = customerName.trim().split(/\s+/).slice(-2).map((part) => part[0]).join('').toLocaleUpperCase('vi');

  useEffect(() => {
    const handleOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false);
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const logout = () => {
    // Thu hồi token ở backend và xóa phiên đăng nhập
    logoutSession();
    setCustomer(null);
    setMenuOpen(false);
    navigate('/');
  };

  const confirmPayment = async () => {
    if (submitting) return;
    setSubmitting(true);
    setAuthRequired(false);
    try {
      const payload = {
        CheckInDate: formatDateForApi(checkout.checkIn),
        CheckOutDate: formatDateForApi(checkout.checkOut),
        Rooms: rooms.map((room) => ({
          RoomID: Number(room.roomId),
          GuestCount: Number(room.guestCount),
          HasForeigner: Boolean(room.hasForeigner),
        })),
        GuestName: checkout.guestName.trim(),
        GuestPhone: checkout.guestPhone.trim(),
        Deposit: paymentOption === 'deposit' ? deposit : total,
      };
      if (checkout.note?.trim()) payload.Note = checkout.note.trim();
      if (checkout.promoCode?.trim()) payload.PromoCode = checkout.promoCode.trim().toUpperCase();

      const booking = await createOnlineBooking(payload);
      if (!booking?.BookingID) throw new Error('Máy chủ không trả về mã booking hợp lệ.');
      sessionStorage.setItem('bookingFinal', JSON.stringify({
        booking,
        checkout,
        paymentOption,
        paymentMethod,
        paymentMethodLabel: paymentMethods.find((method) => method.id === paymentMethod)?.title || paymentMethod,
        displayRooms: rooms.map(({ roomId, number, typeId, typeName, price, guestCount, hasForeigner }) => ({
          roomId,
          number,
          typeId,
          typeName,
          price,
          guestCount,
          hasForeigner,
        })),
        paidAmount,
        remainingAtCounter,
      }));
      navigate('/booking-success');
    } catch (error) {
      const status = error.response?.status;
      const message = error.response?.data?.message || error.message || 'Không thể tạo đặt phòng. Vui lòng thử lại.';
      if (status === 401 || status === 403) {
        setAuthRequired(true);
        setToast({ message: t('Vui lòng đăng nhập bằng tài khoản Khách hàng để đặt phòng.'), type: 'error' });
      } else {
        setToast({ message, type: 'error' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Static UI - DB không lưu
  const paymentMethods = [
    { id: 'vietqr', title: 'Chuyển khoản nhanh qua VietQR 24/7', icon: 'qr', pills: ['Vietcombank', 'MBBank', '+40 Ngân hàng'] },
    { id: 'ewallet', title: 'Ví điện tử (VNPAY-QR, MoMo, ZaloPay)', icon: 'wallet', pills: ['MoMo', 'VNPAY', 'ZaloPay'] },
    { id: 'card', title: 'Thẻ Quốc tế & Nội địa (Visa, Mastercard, NAPAS)', icon: 'card', pills: ['VISA', 'MC', 'NAPAS'] },
  ];

  return (
    <div className="min-h-screen w-full bg-[#F7FBFF] font-['Open_Sans',sans-serif] text-[#526575]">
      <header className="sticky top-0 z-40 border-b border-[#DCECF8] bg-white/95 shadow-[0_2px_5px_rgba(7,90,156,0.04)] backdrop-blur-xl">
        <div className="mx-auto flex h-20 w-full max-w-360 items-center justify-between gap-4 px-8">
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
                <button type="button" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)} className="inline-flex h-12 max-w-56 items-center gap-2.5 rounded-full border border-[#DCECF8] bg-white px-3 text-[14px] font-semibold text-[#075A9C] shadow-[0_1px_1px_rgba(0,0,0,0.05)]">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E8F5FF] text-xs font-bold text-[#075A9C]">{customerInitials}</span>
                  <span className="truncate">{customerName}</span>
                  <FiChevronDown aria-hidden="true" className="h-4 w-4 shrink-0" />
                </button>
                {menuOpen && (
                  <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-52 rounded-xl border border-[#DCECF8] bg-white p-1.5 shadow-xl">
                    <Link role="menuitem" to="/my-bookings" onClick={() => setMenuOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-semibold text-[#526575] hover:bg-[#F7FBFF]">{t('Lịch sử đặt phòng')}</Link>
                    <button type="button" role="menuitem" onClick={logout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold text-[#526575] hover:bg-[#F7FBFF]"><FiLogOut aria-hidden="true" />{t('Đăng xuất')}</button>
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
        {!checkout ? (
          <div className="mx-auto w-full max-w-344">
            <section className="rounded-2xl border border-[#DCECF8] bg-white p-8 text-center shadow-[0_1px_3px_rgba(13,139,234,0.04)]">
              <h1 className="text-[24px] font-bold text-[#075A9C]">{t('Không tìm thấy thông tin đặt phòng')}</h1>
              <p className="mt-2 text-[14px] text-[#526575]">{t('Vui lòng quay lại chọn phòng và hoàn tất thông tin trước khi xác nhận.')}</p>
              <Link to="/rooms" className="mt-5 inline-flex h-11 items-center justify-center rounded-lg bg-[#0D8BEA] px-5 text-sm font-bold text-white">{t('Quay lại chọn phòng')}</Link>
            </section>
          </div>
        ) : (
        <div className="mx-auto w-full max-w-344">
          <div className="mb-6 flex flex-col gap-1.5 px-2">
            <nav aria-label={t('Đường dẫn')} className="flex flex-wrap items-center gap-1 text-[14px] leading-normal text-[#526575]">
              <Link to="/" className="hover:text-[#0D8BEA]">{t('Trang chủ')}</Link><span>›</span>
              <Link to="/rooms" className="hover:text-[#0D8BEA]">{t('Phòng nghỉ')}</Link><span>›</span>
              <Link to="/booking-info" className="hover:text-[#0D8BEA]">{t('Thông tin đặt phòng')}</Link><span>›</span>
              <span className="font-semibold text-[#075A9C]">{t('Xác nhận & Thanh toán cọc')}</span>
            </nav>
            <h1 className="mt-2 text-[32px] leading-normal font-bold text-[#075A9C]">{t('Xác nhận đặt phòng & Thanh toán cọc')}</h1>
            <p className="mt-1 text-[16px] leading-relaxed text-[#526575]">{t('Rà soát phiếu đặt phòng trực tuyến và chọn phương thức thanh toán cọc để giữ phòng.')}</p>
          </div>

          <section aria-label={t('Tiến trình đặt phòng')} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#DCECF8] bg-white px-6 py-5 shadow-[0_1px_3px_rgba(13,139,234,0.04),0_1px_2px_-1px_rgba(13,139,234,0.02)]">
            {[
              { circle: '✓', title: t('BƯỚC 1 • HOÀN THÀNH'), label: t('Chọn phòng & Ngày nghỉ'), state: 'done' },
              { circle: '✓', title: t('BƯỚC 2 • HOÀN THÀNH'), label: t('Thông tin & Khách lưu trú'), state: 'done' },
              { circle: '03', title: t('BƯỚC 3 • ĐANG THỰC HIỆN'), label: t('Xác nhận & Đặt cọc 30%'), state: 'active' },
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
                  }`}>{step.circle}</span>
                  <div>
                    <p className={`text-[13px] leading-normal ${step.state === 'done' ? 'font-bold text-[#2E8B57]' : step.state === 'active' ? 'font-bold text-[#0D8BEA]' : 'font-bold text-[#526575]'}`}>{step.title}</p>
                    <p className="text-[13px] leading-normal text-[#526575]">{step.label}</p>
                  </div>
                </div>
                {index < 3 && <div aria-hidden="true" className={`mx-4 hidden h-0.5 flex-1 xl:block ${index < 2 ? 'bg-[#2E8B57]' : 'bg-[#DCECF8]'}`} />}
              </div>
            ))}
          </section>

          <div className="mt-6 grid items-start gap-7 lg:grid-cols-12">
            <div className="flex min-w-0 flex-col gap-6 lg:col-span-8">
              <section className="rounded-xl border border-[#DCECF8] bg-white p-6.25 shadow-[0_1px_3px_rgba(13,139,234,0.04),0_1px_2px_-1px_rgba(13,139,234,0.02)]">
                <header className="flex items-center gap-3 border-b border-[#DCECF8] pb-4.25">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E8F5FF] text-[#075A9C]"><FiFileText aria-hidden="true" className="h-4 w-4" /></span>
                  <div>
                    <h2 className="text-[18px] leading-normal font-bold text-[#075A9C]">{t('Phiếu Đặt Phòng Trực Tuyến')}</h2>
                    <p className="text-[14px] leading-normal text-[#526575]">{t('Hệ thống bảo lưu danh sách phòng và giữ chỗ chính thức khi hoàn tất cọc')}</p>
                  </div>
                </header>

                <div className="mt-4.25 grid gap-x-6 gap-y-4 rounded-lg border border-[#DCECF8] bg-[#F7FBFF] px-6.25 py-4 sm:grid-cols-2">
                  <div className="flex items-start gap-2.5">
                    <FiUser aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#526575]" />
                    <p className="text-[14px] leading-normal"><span className="text-[#526575]">{t('Khách hàng đại diện (Trưởng đoàn):')}</span><br /><strong className="text-[#075A9C]">{checkout.guestName}</strong></p>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <FiPhone aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#526575]" />
                    <p className="text-[14px] leading-normal"><span className="text-[#526575]">{t('Số điện thoại liên hệ:')}</span><br /><strong className="text-[#075A9C]">{checkout.guestPhone}</strong></p>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <FiArrowRight aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#526575]" />
                    <p className="text-[14px] leading-normal"><span className="text-[#526575]">{t('Ngày dự kiến đến (Check-in):')}</span><br /><strong className="text-[#075A9C]">14:00 — {checkout.checkIn}</strong></p>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <FiArrowLeft aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#526575]" />
                    <p className="text-[14px] leading-normal"><span className="text-[#526575]">{t('Ngày dự kiến đi (Check-out):')}</span><br /><strong className="text-[#075A9C]">12:00 — {checkout.checkOut}</strong></p>
                  </div>
                </div>

                <div className="mt-5 overflow-x-auto rounded-lg border-t border-[#DCECF8]">
                  <table className="w-full min-w-190 border-collapse">
                    <thead>
                      <tr className="border-b border-[#DCECF8] bg-[#F7FBFF] text-left text-[12px] font-bold text-[#075A9C]">
                        <th className="px-3.5 py-3">{t('STT')}</th>
                        <th className="px-3.5 py-3">{t('SỐ PHÒNG')}</th>
                        <th className="px-3.5 py-3">{t('HẠNG PHÒNG & ĐƠN GIÁ')}</th>
                        <th className="px-3.5 py-3">{t('SỐ LƯỢNG & PHÂN LOẠI KHÁCH')}</th>
                        <th className="px-3.5 py-3 text-right">{t('THÀNH TIỀN')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rooms.map((room, index) => (
                        <tr key={room.number} className="border-b border-[#DCECF8] text-[14px]">
                          <td className="px-3.5 py-5 text-[#1E293B]">{index + 1}</td>
                          <td className="px-3.5 py-5 font-bold text-[#075A9C]">{room.number}</td>
                          <td className="px-3.5 py-5">
                            <strong className="block text-[14px] text-[#075A9C]">{room.typeName}</strong>
                            <span className="text-[12px] leading-normal text-[#526575]">{formatPrice(room.price)} {t('/ đêm')} • {t(room.typeId === 'A' ? '1 Giường Queen' : '1 Giường King')}</span>
                          </td>
                          <td className="px-3.5 py-5">
                            <strong className="block text-[14px] text-[#1E293B]">{Number(room.guestCount)} {t('khách')}</strong>
                            <span className="text-[12px] leading-normal text-[#526575]">{room.hasForeigner ? t('2 người, khách nước ngoài') : t('Khách hàng')}</span>
                          </td>
                          <td className="px-3.5 py-5 text-right">
                            <strong className="block text-[14px] text-[#075A9C]">{formatPrice(roomSubtotals[index])}</strong>
                            {room.hasForeigner && <span className="text-[12px] leading-normal text-[#526575]">(340.000 đ × 1.5)</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {checkout.promoCode && (
                  <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-[#DCECF8] bg-[#E8F5FF] px-4 py-3">
                    <p className="text-[12px] leading-normal text-[#075A9C]"><FiTag aria-hidden="true" className="mr-1.5 inline h-3.5 w-3.5" />{t('Mã khuyến mãi cần xác thực:')} <strong>{checkout.promoCode}</strong></p>
                    <p className="shrink-0 text-[12px] font-bold text-[#0D8BEA]">{t('Xác thực khi đặt')}</p>
                  </div>
                )}
              </section>

              <section className="rounded-xl border border-[#DCECF8] bg-white p-6.25 shadow-[0_1px_3px_rgba(13,139,234,0.04),0_1px_2px_-1px_rgba(13,139,234,0.02)]">
                <header className="flex items-center gap-3 border-b border-[#DCECF8] pb-4.25">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E8F5FF] text-[#075A9C]"><FiCreditCard aria-hidden="true" className="h-4 w-4" /></span>
                  <h2 className="text-[18px] leading-normal font-bold text-[#075A9C]">{t('Chọn mức thanh toán & Cổng thanh toán')}</h2>
                </header>

                <div className="mt-5">
                  <p className="mb-3 text-[14px] leading-normal font-bold text-[#075A9C]">{t('MỨC THANH TOÁN TRỰC TUYẾN:')}</p>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <button type="button" onClick={() => setPaymentOption('deposit')} className={`relative flex min-h-35 flex-col items-start justify-center rounded-xl p-4.25 text-left ${paymentOption === 'deposit' ? 'border-2 border-[#0D8BEA] bg-[#F7FBFF]' : 'border border-[#DCECF8] bg-white'}`}>
                      <span className="mb-2 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#0D8BEA]"><span className="h-2.5 w-2.5 rounded-full bg-[#0D8BEA]" /></span>
                      <span className="absolute right-4 top-4 rounded-full bg-[#E8F5FF] px-2.5 py-1 text-[12px] font-semibold text-[#2E8B57]">{t('Khuyên chọn')}</span>
                      <span className="text-[14px] font-bold text-[#526575]">{t('Thanh toán cọc tối thiểu 30%')}</span>
                      <strong className="mt-1 text-[18px] leading-normal text-[#075A9C]">{formatPrice(deposit)}</strong>
                      <span className="mt-1 text-[12px] leading-normal text-[#526575]">{t('Thanh toán {{amount}} còn lại khi làm thủ tục Check-out tại quầy lễ tân.', { amount: formatPrice(remaining) })}</span>
                    </button>
                    <button type="button" onClick={() => setPaymentOption('full')} className={`flex min-h-35 flex-col items-start justify-center rounded-xl p-4.25 text-left ${paymentOption === 'full' ? 'border-2 border-[#0D8BEA] bg-[#F7FBFF]' : 'border border-[#DCECF8] bg-white'}`}>
                      <span className={`mb-2 flex h-5 w-5 items-center justify-center rounded-full border-2 ${paymentOption === 'full' ? 'border-[#0D8BEA]' : 'border-[#CBD5E1]'}`}>{paymentOption === 'full' && <span className="h-2.5 w-2.5 rounded-full bg-[#0D8BEA]" />}</span>
                      <span className="text-[14px] font-bold text-[#526575]">{t('Thanh toán trước toàn bộ 100%')}</span>
                      <strong className="mt-1 text-[18px] leading-normal text-[#075A9C]">{formatPrice(total)}</strong>
                      <span className="mt-1 text-[12px] leading-normal text-[#526575]">{t('Không cần thanh toán tiền phòng khi làm thủ tục Check-out tại quầy lễ tân.')}</span>
                    </button>
                  </div>
                </div>

                <div className="mt-6">
                  <p className="mb-3 text-[14px] leading-normal font-bold text-[#075A9C]">{t('PHƯƠNG THỨC THANH TOÁN TRỰC TUYẾN:')}</p>
                  <div className="space-y-3">
                    {paymentMethods.map((method) => (
                      <button type="button" key={method.id} onClick={() => setPaymentMethod(method.id)} className={`flex w-full items-center justify-between gap-4 rounded-xl p-4.25 text-left ${paymentMethod === method.id ? 'border border-[#0D8BEA] bg-[#F7FBFF]' : 'border border-[#DCECF8] bg-white'}`}>
                        <span className="flex min-w-0 items-center gap-3">
                          <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${paymentMethod === method.id ? 'border-[#0D8BEA]' : 'border-[#CBD5E1]'}`}>{paymentMethod === method.id && <span className="h-2.5 w-2.5 rounded-full bg-[#0D8BEA]" />}</span>
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#DCECF8] bg-[#E8F5FF] text-[#075A9C]">
                            {method.icon === 'qr' ? <span className="text-[12px] font-bold">QR</span> : method.icon === 'wallet' ? <FiUser aria-hidden="true" /> : <FiCreditCard aria-hidden="true" />}
                          </span>
                          <span className="text-[14px] font-bold text-[#526575]">{t(method.title)}</span>
                        </span>
                        <span className="hidden flex-wrap justify-end gap-1.5 sm:flex">
                          {method.pills.map((pill) => <span key={pill} className="rounded-sm border border-[#DCECF8] bg-white px-2.25 py-1.25 text-[12px] text-[#526575]">{pill}</span>)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </section>
            </div>

            <aside className="lg:sticky lg:top-24 lg:col-span-4">
              <section className="rounded-xl border border-[#DCECF8] bg-white p-5.25 shadow-[0_4px_6px_-1px_rgba(0,0,0,0.10),0_2px_4px_-2px_rgba(0,0,0,0.10)]">
                <header className="flex items-center justify-between gap-3 border-b border-[#DCECF8] pb-4.25">
                  <h2 className="text-[18px] leading-normal font-bold text-[#075A9C]">{t('Chi tiết thanh toán')}</h2>
                  <span className="rounded-full border border-[#DCECF8] bg-white px-2.5 py-1 text-[11px] font-bold tracking-[0.44px] text-[#0D8BEA]">{rooms.length} {t('phòng')}</span>
                </header>
                <div className="mt-4 flex flex-col gap-2 rounded-lg border border-[#DCECF8] bg-[#F7FBFF] p-3.25 text-[14px] leading-normal">
                  <p className="flex justify-between"><span>{t('Nhận phòng:')}</span><strong className="font-normal text-[#1E293B]">{checkout.checkIn} (14:00)</strong></p>
                  <p className="flex justify-between"><span>{t('Trả phòng:')}</span><strong className="font-normal text-[#1E293B]">{checkout.checkOut} (12:00)</strong></p>
                  <p className="mt-1 flex justify-between border-t border-[#DCECF8] pt-2.25"><span>{t('Thời gian lưu trú:')}</span><strong className="font-normal text-[#075A9C]">{nights} {t('đêm')} - {rooms.reduce((sum, room) => sum + Number(room.guestCount), 0)} {t('khách')}</strong></p>
                </div>
                <div className="mt-4 space-y-3">
                  {rooms.map((room, index) => (
                    <div key={room.number} className="text-[14px] leading-normal">
                      <div className="flex justify-between gap-3"><p className="text-[#1E293B]">{t('Phòng {{number}}', { number: room.number })} ({room.typeName} - {Number(room.guestCount)} {t('khách')})</p><strong className="text-[#526575]">{formatPrice(roomSubtotals[index])}</strong></div>
                      <p className="mt-1 text-[12px] leading-normal text-[#526575]">{room.hasForeigner ? t('Có khách nước ngoài ×1.5 ({{count}} đêm)', { count: nights }) : t('Đơn giá {{price}} × {{count}} đêm', { price: formatPrice(room.price), count: nights })}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-4 space-y-2 border-t border-[#DCECF8] pt-2.75 text-[14px] leading-normal">
                  <div className="flex justify-between text-[#1E293B]"><span>{t('Tạm tính tiền phòng:')}</span><strong className="text-[#526575]">{formatPrice(subtotal)}</strong></div>
                  <div className="flex items-center justify-between border-t border-[#DCECF8] pt-2.75"><span className="font-semibold text-[#1E293B]">{t('TỔNG CHI PHÍ DỰ KIẾN')}</span><strong className="text-[18px] text-[#075A9C]">{formatPrice(total)}</strong></div>
                  {checkout.promoCode && (
                    <p className="text-[12px] leading-normal text-[#526575]">{t('* Mã giảm giá sẽ được hệ thống xác thực và áp dụng khi xác nhận đặt phòng.')}</p>
                  )}
                </div>
                <div className="mt-4 rounded-xl border border-[#DCECF8] bg-[#F7FBFF] p-4.25">
                  <div className="flex items-center justify-between gap-3 border-b border-[#DCECF8] pb-4">
                    <span className="text-[14px] font-bold text-[#075A9C]">{paymentOption === 'deposit' ? t('TIỀN CỌC TỐI THIỂU (30%):') : t('THANH TOÁN TOÀN BỘ (100%):')}</span>
                    <strong className="text-[24px] leading-normal text-[#075A9C]">{formatPrice(paidAmount)}</strong>
                  </div>
                  <div className="mt-2 flex justify-between gap-3 pt-2 text-[14px] leading-normal text-[#1E293B]"><span>{t('Còn lại thanh toán tại quầy:')}</span><strong className="text-[16px] text-[#0D8BEA]">{formatPrice(remainingAtCounter)}</strong></div>
                </div>
                <button type="button" onClick={confirmPayment} disabled={submitting} className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0D8BEA] px-4 py-3.5 text-[14px] leading-normal font-bold text-white shadow-[0_4px_6px_-1px_rgba(0,0,0,0.10),0_2px_4px_-2px_rgba(0,0,0,0.10)] disabled:cursor-not-allowed disabled:opacity-60">
                  {submitting ? t('Đang tạo đặt phòng...') : paymentOption === 'deposit' ? t('Xác nhận & Thanh toán cọc') : t('Xác nhận & Thanh toán')} <FiArrowRight aria-hidden="true" className="h-4 w-4" />
                </button>
                {authRequired && <Link to="/login?redirect=/booking-confirm" className="mt-2 block text-center text-sm font-semibold text-[#0D8BEA]">{t('Đăng nhập bằng tài khoản Khách hàng')}</Link>}
                <button type="button" onClick={() => navigate('/booking-info')} className="mt-2.5 flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[#DCECF8] bg-[#F7FBFF] px-4.25 py-2.75 text-[14px] leading-normal font-bold text-[#526575]"><FiArrowLeft aria-hidden="true" className="h-4 w-4" />{t('Quay lại chỉnh sửa thông tin')}</button>
              </section>
            </aside>
          </div>
        </div>
        )}
      </main>

      <CustomerFooter />
      <FloatingAiChatbot />
      <ToastNotification message={toast?.message} type={toast?.type} />
    </div>
  );
}

function CustomerFooter() {
  const { t } = useLanguage();
  return (
    <footer id="contact" className="border-t border-[#DCECF8] bg-white px-8 pb-8 pt-8">
      <div className="mx-auto max-w-344">
        <div className="grid grid-cols-1 gap-8 border-b border-[#DCECF8] pb-6 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col items-start gap-4">
            <Link to="/" className="flex items-center gap-2 text-[#075A9C]"><FaHotel aria-hidden="true" className="h-5 w-5" /><span className="text-[20px] font-bold">Grand Hotel</span></Link>
            <p className="max-w-[320px] text-xs leading-normal text-[#526575]">{t('Hệ thống nghỉ dưỡng cao cấp chuẩn mực quốc tế, mang lại trải nghiệm lưu trú sang trọng, chu đáo và thư thái cho quý khách.')}</p>
            <div className="flex gap-3 text-[#075A9C]"><a href="/#contact" aria-label={t('Facebook')}><FiFacebook /></a><a href="/#contact" aria-label={t('Instagram')}><FiInstagram /></a><a href="/#contact" aria-label={t('Liên hệ')}><FiMessageCircle /></a></div>
          </div>
          <div><h2 className="mb-2 text-sm font-bold text-[#075A9C]">{t('KHÁM PHÁ')}</h2><ul className="flex flex-col gap-2 text-sm text-[#526575]"><li><Link to="/rooms">{t('Danh sách hạng phòng')}</Link></li><li><a href="/#facilities">{t('Dịch vụ & Tiện ích')}</a></li><li>{t('Ưu đãi đặc biệt')}</li><li>{t('Hỗ trợ check-in')}</li></ul></div>
          <div><h2 className="mb-2 text-sm font-bold text-[#075A9C]">{t('CHÍNH SÁCH & QUY ĐỊNH')}</h2><ul className="flex flex-col gap-1.5 text-sm text-[#526575]">{policies.map((policy) => <li key={policy}>{t(policy)}</li>)}</ul></div>
          <div className="flex flex-col items-start gap-2"><h2 className="mb-1 text-sm font-bold text-[#075A9C]">{t('LIÊN HỆ')}</h2><p className="flex items-start gap-1 text-sm text-[#526575]"><FiMapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />120 Đại Lộ Hoàng Gia, TP. Hồ Chí Minh</p><p className="text-sm text-[#526575]">+84 (0) 28 3822 8888</p><p className="text-sm text-[#526575]">booking@grandhotel.vn</p></div>
        </div>
        <div className="flex flex-col justify-between gap-3 pt-6 text-xs text-[#526575] sm:flex-row sm:items-center"><p>{t('© 2026 Grand Hotel Group. Bảo lưu mọi quyền.')}</p><div className="flex gap-4"><span>{t('Điều khoản')}</span><span>{t('Bảo mật')}</span><span>{t('Quy chế')}</span></div></div>
      </div>
    </footer>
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
    setMessages((items) => [...items, { id: items.length, sender: 'user', text: message }, { id: items.length + 1, sender: 'bot', text: 'Mỗi phòng phục vụ tối đa 3 khách. Giá phòng được tính theo số đêm, phụ thu khách thứ 3 và khách nước ngoài.' }]);
    setInput('');
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end sm:right-8" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
      {open && (
        <section aria-label={t('Trợ lý AI Grand Hotel')} className="mb-4 flex h-130 w-95 max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-[#DCECF8] bg-white shadow-2xl">
          <header className="flex items-center gap-3 bg-linear-to-r from-[#0D8BEA] to-[#075A9C] p-4 text-white"><img src="/images/chatbot-mascot.png" alt="" className="h-10 w-10 rounded-full bg-white object-contain" /><div className="min-w-0 flex-1"><h2 className="text-sm font-bold">{t('Trợ lý AI Grand Hotel')}</h2><p className="text-[11px] text-blue-50">{t('Trực tuyến • Hỗ trợ 24/7')}</p></div><button type="button" aria-label={t('Đóng cửa sổ chat')} onClick={() => setOpen(false)} className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/15"><FiX /></button></header>
          <div role="log" aria-live="polite" className="flex-1 space-y-3 overflow-y-auto bg-[#F7FBFF] p-4">{messages.map((message) => <div key={message.id} className={`flex ${message.sender === 'user' ? 'justify-end' : 'justify-start'}`}><p className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${message.sender === 'user' ? 'bg-[#0D8BEA] text-white' : 'border border-[#DCECF8] bg-white text-[#526575]'}`}>{message.sender === 'bot' ? t(message.text) : message.text}</p></div>)}</div>
          <form onSubmit={(event) => { event.preventDefault(); sendText(input); }} className="flex items-center gap-2 border-t border-[#DCECF8] bg-white p-3">
            <input aria-label={t('Nhập tin nhắn')} value={input} onChange={(event) => setInput(event.target.value)} placeholder={t('Nhập câu hỏi của bạn...')} className="h-10 min-w-0 flex-1 rounded-lg border border-[#DCECF8] px-3 text-sm outline-none focus:border-[#0D8BEA]" />
            <button type="submit" aria-label={t('Gửi tin nhắn')} disabled={!input.trim()} className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0D8BEA] text-white disabled:opacity-50"><FiSend /></button>
          </form>
        </section>
      )}
      {!open && hovered && !greetingDismissed && (
        <section className="relative mb-4 w-75 rounded-2xl border border-[#DCECF8] bg-white p-4 shadow-xl">
          <button type="button" aria-label={t('Ẩn thẻ chào')} onClick={() => setGreetingDismissed(true)} className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full text-[#526575] hover:bg-[#F7FBFF]"><FiX /></button>
          <div className="mb-3 flex items-center gap-2 pr-5"><FiStar className="h-4 w-4 text-[#0D8BEA]" /><span className="text-[11px] font-bold text-[#075A9C]">{t('TRỢ LÝ AI GRAND HOTEL')}</span></div>
          <p className="mb-3 text-xs leading-relaxed text-[#526575]">{t('Dạ em chào quý khách! Em có thể giúp quý khách tìm phòng ưng ý, kiểm tra giá tốt nhất hoặc tư vấn dịch vụ tiện ích ngay nhé!')}</p>
          <div className="flex flex-wrap gap-2">{['Giá phòng các hạng', 'Gợi ý phòng cho 4 khách', 'Quy định phụ thu & đặt cọc'].map((suggestion) => <button key={suggestion} type="button" onClick={() => { setOpen(true); setHovered(false); sendText(suggestion); }} className="rounded-full border border-[#DCECF8] bg-[#F7FBFF] px-2.5 py-1 text-[11px] font-semibold text-[#075A9C]">{t(suggestion)}</button>)}</div>
        </section>
      )}
      {!open && hovered && <span className="absolute right-full top-1/2 mr-3 -translate-y-1/2 whitespace-nowrap rounded-full bg-slate-900/90 px-3.5 py-1.5 text-xs font-medium text-white shadow-lg">{t('Bấm để chat với Trợ lý Grand Hotel')}</span>}
      {!open && <button type="button" aria-label={t('Mở Trợ lý AI Grand Hotel')} onClick={() => setOpen(true)} className="chatbot-trigger relative flex h-24 w-24 items-center justify-center bg-transparent"><span aria-hidden="true" className="chatbot-sparkle chatbot-sparkle-one">✦</span><span aria-hidden="true" className="chatbot-sparkle chatbot-sparkle-two">✦</span><span aria-hidden="true" className="chatbot-sparkle chatbot-sparkle-three">✦</span><span aria-hidden="true" className="chatbot-antenna-glow" /><img src="/images/chatbot-mascot.png" alt={t('Linh vật robot Grand Hotel')} className="chatbot-mascot h-24 w-24 object-contain drop-shadow-xl" /><span aria-hidden="true" className="chatbot-online-indicator" /></button>}
    </div>
  );
}

export default BookingConfirmPage;
