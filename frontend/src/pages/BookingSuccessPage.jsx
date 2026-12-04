import { useEffect, useState } from 'react';
import {
  FiArrowLeft,
  FiArrowRight,
  FiCheck,
  FiCheckCircle,
  FiCopy,
  FiFacebook,
  FiInstagram,
  FiMail,
  FiMapPin,
  FiMessageCircle,
  FiPhone,
  FiSend,
  FiStar,
  FiX,
} from 'react-icons/fi';
import { FaHotel } from 'react-icons/fa';
import { Link, useNavigate } from 'react-router-dom';
import { logout as logoutSession } from '../services/authService';
import CustomerNavbar from '../components/CustomerNavbar';
import ToastNotification from '../components/ToastNotification';
import { getCustomerUser } from '../utils/auth';
import { useLanguage } from '../context/useLanguage';

function readBookingFinal() {
  const value = sessionStorage.getItem('bookingFinal');
  if (!value) return null;
  try {
    const finalData = JSON.parse(value);
    return finalData?.booking?.BookingID ? finalData : null;
  } catch (error) {
    console.error('Không thể đọc dữ liệu bookingFinal.', error);
    return null;
  }
}

const formatBookingDate = (value) => {
  const date = String(value || '').slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : '—';
};
function getCustomer() {
  return getCustomerUser();
}

function BookingSuccessPage() {
  const { lang, t } = useLanguage();
  const formatPrice = (amount) => `${Number(amount || 0).toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN')} ${lang === 'en' ? 'VND' : 'VNĐ'}`;
  const [customer, setCustomer] = useState(getCustomer);
  const [toast, setToast] = useState(null);
  const navigate = useNavigate();
  const [finalData] = useState(readBookingFinal);
  const booking = finalData?.booking;
  const bookingCode = booking?.BookingID ? `BK-${String(booking.BookingID).padStart(6, '0')}` : '';
  const estimatedTotal = Number(booking?.EstimatedTotal || 0);
  const estimatedDiscount = Number(booking?.EstimatedDiscount || 0);
  const payableTotal = Math.max(0, estimatedTotal - estimatedDiscount);
  const bookingRooms = Array.isArray(booking?.Rooms) ? booking.Rooms : [];
  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!booking) return;
    sessionStorage.removeItem('pendingBooking');
    sessionStorage.removeItem('bookingCheckout');
  }, [booking]);

  const logout = () => {
    // Thu hồi token ở backend và xóa phiên đăng nhập
    logoutSession();
    setCustomer(null);
    navigate('/');
  };

  const copyBookingCode = async () => {
    try {
      await navigator.clipboard.writeText(bookingCode);
    } catch (error) {
      console.error('Không thể sao chép mã đặt phòng.', error);
    }
    setToast({ message: t('Đã sao chép mã đặt phòng {{code}}!', { code: bookingCode }), type: 'success' });
  };

  const steps = [
    [t('BƯỚC 1 • HOÀN THÀNH'), t('Chọn phòng & Ngày nghỉ')],
    [t('BƯỚC 2 • HOÀN THÀNH'), t('Thông tin & Khách lưu trú')],
    [t('BƯỚC 3 • HOÀN THÀNH'), t('Xác nhận & Đặt cọc 30%')],
    [t('BƯỚC 4 • HOÀN THÀNH'), t('Hoàn tất lưu trú & Nhận phòng')],
  ];

  return (
    <div className="min-h-screen w-full bg-[#F7FBFF] font-['Open_Sans',sans-serif] text-[#526575]">
      <CustomerNavbar customer={customer} onLogout={logout} />

      <main className="mx-auto w-full max-w-360 px-5 py-6 sm:px-8">
        {!booking ? (
          <section className="rounded-2xl border border-[#DCECF8] bg-white px-6 py-12 text-center shadow-[0_1px_2px_rgba(0,0,0,0.05)] sm:px-8">
            <h1 className="text-[24px] font-bold text-[#075A9C]">{t('Chưa có đơn đặt phòng')}</h1>
            <p className="mt-2 text-[16px] text-[#526575]">{t('Không tìm thấy kết quả đặt phòng trong phiên này.')}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-4">
              <Link to="/" className="flex min-h-12 items-center justify-center rounded-xl border border-[#DCECF8] bg-[#F7FBFF] px-5 text-sm font-bold text-[#0D8BEA]">{t('Về trang chủ')}</Link>
              <Link to="/my-bookings" className="flex min-h-12 items-center justify-center rounded-xl bg-[#0D8BEA] px-5 text-sm font-bold text-white">{t('Lịch sử đặt phòng')}</Link>
            </div>
          </section>
        ) : (
        <>
        <nav aria-label={t('Đường dẫn')} className="mb-6 flex flex-wrap items-center gap-1 text-sm leading-normal text-[#526575]">
          <Link to="/" className="text-[#526575]">{t('Trang chủ')}</Link><span aria-hidden="true" className="px-0.5">›</span>
          <Link to="/rooms" className="text-[#526575]">{t('Phòng nghỉ')}</Link><span aria-hidden="true" className="px-0.5">›</span>
          <Link to="/booking-info" className="text-[#526575]">{t('Thông tin đặt phòng')}</Link><span aria-hidden="true" className="px-0.5">›</span>
          <Link to="/booking-confirm" className="text-[#526575]">{t('Xác nhận & Thanh toán cọc')}</Link><span aria-hidden="true" className="px-0.5">›</span>
          <span className="font-semibold text-[#075A9C]">{t('Kết quả đặt phòng')}</span>
        </nav>

        <div className="mb-6">
          <h1 className="text-[32px] leading-normal font-bold text-[#075A9C]">{t('Kết quả đặt phòng')}</h1>
          <p className="mt-1 text-[16px] leading-normal text-[#526575]">{t('Thông tin đặt phòng đã được ghi nhận trên hệ thống Grand Hotel.')}</p>
        </div>

        <section aria-label={t('Tiến trình đặt phòng')} className="mb-6 rounded-xl border border-[#DCECF8] bg-white px-5 py-5 shadow-[0_1px_3px_0_rgba(13,139,234,0.04),0_1px_2px_-1px_rgba(13,139,234,0.02)]">
          <div className="flex flex-col items-stretch gap-5 md:flex-row md:flex-wrap md:items-center md:justify-between xl:flex-nowrap">
            {steps.map(([label, description], index) => (
              <div key={label} className="contents">
                <div className="flex items-center gap-3.5">
                  <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${index === 3 ? 'bg-[#2E8B57] text-white' : 'border-2 border-[#A7F3D0] bg-[#ECFDF5] text-[#2E8B57]'} ${index === 3 ? 'shadow-[0_1px_2px_rgba(0,0,0,0.05)]' : 'shadow-[0_0_0_8px_rgba(236,253,245,0.65)]'}`}>
                    <FiCheck aria-hidden="true" className="h-5 w-5" strokeWidth={3} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[14px] leading-normal font-bold text-[#2E8B57]">{label}</p>
                    <p className="text-[14px] leading-normal text-[#526575]">{description}</p>
                  </div>
                </div>
                {index < steps.length - 1 && (
                  <span aria-hidden="true" className="hidden h-0.5 min-w-4 flex-1 rounded-full bg-[#A7F3D0] md:block xl:block" />
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="relative overflow-hidden rounded-2xl border border-[#DCECF8] bg-white px-6 py-12 shadow-[0_1px_2px_rgba(0,0,0,0.05)] sm:px-8">
          <div className="pointer-events-none absolute left-1/2 -top-16 h-36 w-96 -translate-x-1/2 rounded-full bg-[#ECFDF5] blur-3xl" />
          <div className="relative flex flex-col items-center text-center">
            <div className="relative flex size-20 items-center justify-center rounded-full border-2 border-[#A7F3D0] bg-[#ECFDF5]">
              <span className="absolute -inset-0.5 rounded-full shadow-[0_0_0_8px_rgba(236,253,245,0.8),0_1px_2px_rgba(0,0,0,0.05)]" />
              <FiCheckCircle aria-hidden="true" className="relative h-10 w-10 text-[#2E8B57]" />
            </div>

            <h2 className="mt-8 text-[24px] leading-normal font-bold text-[#075A9C]">
              {t('Đặt phòng & Thanh toán cọc thành công!')}
            </h2>
            <p className="mt-2 max-w-2xl text-[16px] leading-normal text-[#526575]">
              {t('Phiếu đặt phòng trực tuyến của quý khách đã được xác nhận trên hệ thống Grand Hotel.')}
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <div className="flex items-center gap-2 rounded-full border border-[#DCECF8] bg-[#F7FBFF] px-4.25 py-2.25 text-[14px] leading-normal">
                <span className="text-[#526575]">{t('Mã đặt phòng:')}</span>
                <strong className="font-bold text-[#0D8BEA]">{bookingCode}</strong>
                <button type="button" aria-label={t('Sao chép mã {{code}}', { code: bookingCode })} onClick={copyBookingCode} className="ml-1 flex h-6 w-6 items-center justify-center text-[#526575] hover:text-[#0D8BEA]">
                  <FiCopy aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>
              <div className="rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-4.25 py-2.25 text-[14px] leading-normal font-normal text-[#2E8B57]">
                {t('Trạng thái đơn:')} {t(booking.Status || 'Không xác định')}
              </div>
              <div className="flex items-center gap-1.5 rounded-full border border-[#BAE6FD] bg-[#E8F5FF] px-4.25 py-2.25 text-[14px] leading-normal text-[#075A9C]">
                <FiCheckCircle aria-hidden="true" className="h-4 w-4 text-[#0D8BEA]" />
                <span>{t('Tiền cọc ghi nhận:')} {formatPrice(booking.Deposit)}</span>
              </div>
              {finalData.paymentMethodLabel && <div className="rounded-full border border-[#DCECF8] bg-white px-4.25 py-2.25 text-[14px] text-[#526575]">{t('Phương thức đã chọn:')} {t(finalData.paymentMethodLabel)}</div>}
            </div>

            <div className="mt-8 grid w-full max-w-3xl gap-5 rounded-xl border border-[#DCECF8] bg-[#F7FBFF] p-5 text-left sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold text-[#526575]">{t('NGƯỜI ĐẶT')}</p>
                <p className="mt-1 font-bold text-[#075A9C]">{booking.GuestName}</p>
                <p className="mt-1 text-sm text-[#526575]">{booking.GuestPhone}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#526575]">{t('THỜI GIAN LƯU TRÚ')}</p>
                <p className="mt-1 text-sm text-[#526575]">{t('Nhận phòng:')} {formatBookingDate(booking.ExpectedCheckIn)}</p>
                <p className="mt-1 text-sm text-[#526575]">{t('Trả phòng:')} {formatBookingDate(booking.ExpectedCheckOut)}</p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-xs font-semibold text-[#526575]">{t('PHÒNG ĐÃ ĐẶT ({{count}})', { count: bookingRooms.length })}</p>
                <div className="mt-2 space-y-2">
                  {bookingRooms.map((room) => (
                    <div key={room.DetailID || room.RoomID} className="flex flex-wrap justify-between gap-2 rounded-lg border border-[#DCECF8] bg-white px-3 py-2 text-sm">
                      <span className="font-semibold text-[#075A9C]">{t('Phòng {{number}}', { number: room.RoomNumber })} — {room.TypeName} ({room.GuestCount} {t('khách')})</span>
                      <span className="text-[#526575]">{formatPrice(room.SubTotal)}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="sm:col-span-2 border-t border-[#DCECF8] pt-4">
                <p className="flex justify-between gap-4 text-sm text-[#526575]"><span>{t('Tổng tiền trước giảm:')}</span><strong>{formatPrice(estimatedTotal)}</strong></p>
                {estimatedDiscount > 0 && (
                  <p className="mt-2 flex justify-between gap-4 text-sm text-[#526575]">
                    <span>{t('Giảm giá')}{booking.PromoCode ? ` (${booking.PromoCode})` : ''}:</span>
                    <strong>- {formatPrice(estimatedDiscount)}</strong>
                  </p>
                )}
                <p className="mt-2 flex justify-between gap-4 text-sm font-bold text-[#075A9C]"><span>{t('Tổng sau giảm:')}</span><strong>{formatPrice(payableTotal)}</strong></p>
                <p className="mt-2 flex justify-between gap-4 text-sm text-[#526575]"><span>{t('Tiền cọc ghi nhận:')}</span><strong>{formatPrice(booking.Deposit)}</strong></p>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <button type="button" onClick={() => navigate('/')} className="flex min-h-12 items-center justify-center gap-1.5 rounded-xl border border-[#DCECF8] bg-[#F7FBFF] px-4.25 py-2.75 text-[14px] leading-normal font-bold text-[#0D8BEA]">
                <FiArrowLeft aria-hidden="true" className="h-4 w-4" />{t('Về trang chủ')}
              </button>
              <button type="button" onClick={() => navigate('/my-bookings')} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#0D8BEA] px-4 py-3.5 text-[14px] leading-normal font-bold text-white shadow-[0_4px_6px_-1px_rgba(0,0,0,0.10),0_2px_4px_-2px_rgba(0,0,0,0.10)]">
                {t('Xem lịch sử đặt phòng')} <FiArrowRight aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>
        </>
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
  const policies = ['Quy chế lưu trú khách sạn', 'Chính sách đặt cọc 30%', 'Quy định phụ thu khách & Quốc tịch', 'Bảo mật thông tin khách hàng'];
  return (
    <footer id="contact" className="border-t border-[#DCECF8] bg-white px-5 pb-8 pt-8 sm:px-8">
      <div className="mx-auto max-w-344">
        <div className="grid grid-cols-1 gap-8 border-b border-[#DCECF8] pb-6 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col items-start gap-4">
            <Link to="/" className="flex items-center gap-2 text-[#075A9C]"><FaHotel aria-hidden="true" className="h-5 w-5" /><span className="text-[20px] font-bold">Grand Hotel</span></Link>
            <p className="max-w-[320px] text-xs leading-normal text-[#526575]">{t('Hệ thống nghỉ dưỡng cao cấp chuẩn mực quốc tế, mang lại trải nghiệm lưu trú sang trọng, chu đáo và thư thái cho quý khách.')}</p>
            <div className="flex gap-3 text-[#075A9C]"><a href="/#contact" aria-label={t('Facebook')}><FiFacebook /></a><a href="/#contact" aria-label={t('Instagram')}><FiInstagram /></a><a href="/#contact" aria-label={t('Liên hệ')}><FiMessageCircle /></a></div>
          </div>
          <div><h2 className="mb-2 text-sm font-bold text-[#075A9C]">{t('KHÁM PHÁ')}</h2><ul className="flex flex-col gap-2 text-sm text-[#526575]"><li><Link to="/rooms">{t('Danh sách hạng phòng')}</Link></li><li><a href="/#facilities">{t('Dịch vụ & Tiện ích')}</a></li><li>{t('Ưu đãi đặc biệt')}</li><li>{t('Hỗ trợ check-in')}</li></ul></div>
          <div><h2 className="mb-2 text-sm font-bold text-[#075A9C]">{t('CHÍNH SÁCH & QUY ĐỊNH')}</h2><ul className="flex flex-col gap-1.5 text-sm text-[#526575]">{policies.map((policy) => <li key={policy}>{t(policy)}</li>)}</ul></div>
          <div className="flex flex-col items-start gap-2"><h2 className="mb-1 text-sm font-bold text-[#075A9C]">{t('LIÊN HỆ')}</h2><p className="flex items-start gap-1 text-sm text-[#526575]"><FiMapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />120 Đại Lộ Hoàng Gia, TP. Hồ Chí Minh</p><p className="flex items-center gap-1 text-sm text-[#526575]"><FiPhone />+84 (0) 28 3822 8888</p><p className="flex items-center gap-1 text-sm text-[#526575]"><FiMail />booking@grandhotel.vn</p></div>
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
          <form onSubmit={(event) => { event.preventDefault(); sendText(input); }} className="flex items-center gap-2 border-t border-[#DCECF8] bg-white p-3"><input aria-label={t('Nhập tin nhắn')} value={input} onChange={(event) => setInput(event.target.value)} placeholder={t('Nhập câu hỏi của bạn...')} className="h-10 min-w-0 flex-1 rounded-lg border border-[#DCECF8] px-3 text-sm outline-none focus:border-[#0D8BEA]" /><button type="submit" aria-label={t('Gửi tin nhắn')} disabled={!input.trim()} className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0D8BEA] text-white disabled:opacity-50"><FiSend /></button></form>
        </section>
      )}
      {!open && hovered && !greetingDismissed && (
        <section className="relative mb-4 w-75 rounded-2xl border border-[#DCECF8] bg-white p-4 shadow-xl">
          <button type="button" aria-label={t('Ẩn thẻ chào')} onClick={() => setGreetingDismissed(true)} className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full text-[#526575] hover:bg-[#F7FBFF]"><FiX /></button>
          <div className="mb-3 flex items-center gap-2 pr-5"><FiStar className="h-4 w-4 text-[#0D8BEA]" /><span className="text-[11px] font-bold text-[#075A9C]">{t('TRỢ LÝ AI GRAND HOTEL')}</span></div>
          <p className="mb-3 text-xs leading-relaxed text-[#526575]">{t('Dạ em chào quý khách! Em có thể giúp quý khách tìm phòng ưng ý, kiểm tra giá tốt nhất hoặc tư vấn dịch vụ tiện ích ngay nhé!')}</p>
          <div className="flex flex-wrap gap-2">
            {['Giá phòng các hạng', 'Gợi ý phòng cho 4 khách', 'Quy định phụ thu & đặt cọc'].map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => { setOpen(true); setHovered(false); sendText(suggestion); }}
                className="rounded-full border border-[#DCECF8] bg-[#F7FBFF] px-2.5 py-1 text-[11px] font-semibold text-[#075A9C]"
              >
                {t(suggestion)}
              </button>
            ))}
          </div>
        </section>
      )}
      {!open && hovered && <span className="absolute right-full top-1/2 mr-3 -translate-y-1/2 whitespace-nowrap rounded-full bg-slate-900/90 px-3.5 py-1.5 text-xs font-medium text-white shadow-lg">{t('Bấm để chat với Trợ lý Grand Hotel')}</span>}
      {!open && <button type="button" aria-label={t('Mở Trợ lý AI Grand Hotel')} onClick={() => setOpen(true)} className="chatbot-trigger relative flex h-24 w-24 items-center justify-center bg-transparent"><span aria-hidden="true" className="chatbot-sparkle chatbot-sparkle-one">✦</span><span aria-hidden="true" className="chatbot-sparkle chatbot-sparkle-two">✦</span><span aria-hidden="true" className="chatbot-sparkle chatbot-sparkle-three">✦</span><span aria-hidden="true" className="chatbot-antenna-glow" /><img src="/images/chatbot-mascot.png" alt={t('Linh vật robot Grand Hotel')} className="chatbot-mascot h-24 w-24 object-contain drop-shadow-xl" /><span aria-hidden="true" className="chatbot-online-indicator" /></button>}
    </div>
  );
}

export default BookingSuccessPage;
