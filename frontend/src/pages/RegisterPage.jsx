import { useEffect, useRef, useState } from 'react';
import { FcGoogle } from 'react-icons/fc';
import {
  FiArrowLeft,
  FiAtSign,
  FiAward,
  FiCheckCircle,
  FiClock,
  FiEye,
  FiEyeOff,
  FiHome,
  FiLock,
  FiMail,
  FiPhone,
  FiSmartphone,
  FiUser,
} from 'react-icons/fi';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import ToastNotification from '../components/ToastNotification';
import { getErrorMessage } from '../services/apiClient';
import { register } from '../services/authService';
import { resolvePostLoginPath } from '../utils/auth';

const USERNAME_PATTERN = /^[A-Za-z0-9_.]{3,50}$/;
const PHONE_PATTERN = /^\+?\d{9,15}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

const hotelBenefits = [
  {
    icon: FiAward,
    title: 'Ưu đãi Thành viên',
    description: 'Giảm trực tiếp tới 15% giá phòng & tích điểm',
  },
  {
    icon: FiClock,
    title: 'Nhận phòng Ưu tiên',
    description: 'Check-in nhanh tại quầy và hỗ trợ nhận phòng sớm',
  },
  {
    icon: FiSmartphone,
    title: 'Quản lý Linh hoạt',
    description: 'Theo dõi lịch trình, dịch vụ phòng & hóa đơn 24/7',
  },
];

function RegisterField({
  id,
  label,
  icon: Icon,
  placeholder,
  type = 'text',
  value,
  onChange,
  action,
  autoComplete,
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold text-[#075A9C]">
        {label}
      </label>
      <div className="flex h-10 items-center gap-3 rounded-lg border border-[#DCECF8] bg-white px-3 focus-within:border-[#0D8BEA] focus-within:ring-1 focus-within:ring-[#0D8BEA]">
        <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-[#526575]" />
        <input
          id={id}
          name={id}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          className="h-full min-w-0 flex-1 border-0 bg-transparent text-sm text-[#075A9C] outline-none placeholder:text-[#526575]"
        />
        {action}
      </div>
    </div>
  );
}

function RegisterPage() {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState(null);
  const timeoutRef = useRef(null);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const loginLink = searchParams.has('redirect')
    ? `/login?${new URLSearchParams({ redirect: searchParams.get('redirect') }).toString()}`
    : '/login';

  useEffect(
    () => () => {
      window.clearTimeout(timeoutRef.current);
    },
    [],
  );

  const notify = (message, type, destination) => {
    window.clearTimeout(timeoutRef.current);
    setToast({ message, type });
    timeoutRef.current = window.setTimeout(() => {
      if (destination) {
        navigate(destination);
      } else {
        setToast(null);
      }
    }, destination ? 1000 : 3000);
  };

  const handleRegister = async (event) => {
    event.preventDefault();
    if (submitting) return;

    if (
      !fullName.trim() ||
      !phone.trim() ||
      !username.trim() ||
      !password ||
      !confirmPassword
    ) {
      notify('Vui lòng điền đầy đủ các thông tin bắt buộc!', 'error');
      return;
    }

    if (!PHONE_PATTERN.test(phone.replace(/[\s.\-()]/g, ''))) {
      notify('Số điện thoại không hợp lệ!', 'error');
      return;
    }

    if (email.trim() && !EMAIL_PATTERN.test(email.trim())) {
      notify('Email không hợp lệ!', 'error');
      return;
    }

    if (!USERNAME_PATTERN.test(username.trim())) {
      notify('Tên đăng nhập gồm 3-50 ký tự: chữ, số, dấu chấm hoặc gạch dưới!', 'error');
      return;
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      notify(`Mật khẩu phải có tối thiểu ${MIN_PASSWORD_LENGTH} ký tự!`, 'error');
      return;
    }

    if (password !== confirmPassword) {
      notify('Mật khẩu xác nhận không khớp!', 'error');
      return;
    }

    if (!agreeTerms) {
      notify(
        'Vui lòng đồng ý với Điều khoản dịch vụ & Chính sách bảo mật!',
        'error',
      );
      return;
    }

    setSubmitting(true);
    try {
      const user = await register({
        fullName: fullName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        username: username.trim(),
        password,
      });
      notify(
        'Đăng ký tài khoản thành công! Đang chuyển hướng...',
        'success',
        resolvePostLoginPath(user.Role, searchParams.get('redirect')),
      );
    } catch (error) {
      notify(getErrorMessage(error, 'Đăng ký thất bại, vui lòng thử lại.'), 'error');
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-[#F7FBFF] lg:flex-row">
      <section
        className="flex min-h-170 w-full flex-col justify-between bg-[#075A9C] bg-cover bg-center p-8 lg:sticky lg:top-0 lg:h-screen lg:w-1/2 lg:p-12"
        style={{
          backgroundImage:
            "linear-gradient(125deg, rgb(7 90 156 / 92%) 0%, rgb(7 90 156 / 86%) 55%, rgb(13 139 234 / 78%) 100%), url('/images/login-hotel.jpeg')",
        }}
      >
        <header className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/15 text-white backdrop-blur-sm">
            <FiHome aria-hidden="true" className="h-5 w-5" />
          </div>
          <div>
            <p className="text-2xl font-extrabold tracking-wide text-white">GRAND HOTEL</p>
            <p className="text-sm text-[#E8F5FF]">
              Nghỉ dưỡng Đẳng cấp &amp; Dịch vụ Tận tâm
            </p>
          </div>
        </header>

        <div className="my-12 flex flex-col gap-6 lg:my-0">
          <div className="space-y-3">
            <h1 className="text-[40px] font-extrabold leading-tight text-balance text-white xl:text-5xl">
              Trở thành thành viên Grand Hotel
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-[#E8F5FF]">
              Tạo tài khoản miễn phí để nhận ngay đặc quyền đặt phòng giá ưu đãi và quản lý kỳ nghỉ của bạn mọi lúc, mọi nơi.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {hotelBenefits.map(({ icon: Icon, title, description }) => (
              <article
                key={title}
                className="rounded-xl border border-white/20 bg-white/10 p-4 text-white backdrop-blur-sm"
              >
                <span className="mb-3 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/15">
                  <Icon aria-hidden="true" className="h-4 w-4 text-[#FFC542]" />
                </span>
                <h2 className="mb-1 text-base font-semibold">{title}</h2>
                <p className="text-sm leading-relaxed text-[#E8F5FF]">
                  {description}
                </p>
              </article>
            ))}
          </div>
        </div>

        <footer className="flex flex-wrap justify-between gap-3 border-t border-white/15 pt-5 text-sm text-[#DCECF8]">
          <p>
            Hotline hỗ trợ 24/7: <strong>1900 6868</strong> • © 2026 Grand Hotel
          </p>
          <p>Điều khoản • Chính sách bảo mật</p>
        </footer>
      </section>

      <section className="flex min-h-screen w-full flex-col justify-between overflow-y-auto bg-[#F7FBFF] p-8 lg:w-1/2 lg:p-12">
        <div>
          <Link
            to="/customer"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#526575] hover:text-[#075A9C]"
          >
            <FiArrowLeft aria-hidden="true" className="h-4 w-4" />
            Quay lại trang chủ
          </Link>
        </div>

        <main className="my-auto mx-auto w-full max-w-135 py-6">
          <div className="rounded-2xl border border-[#DCECF8] bg-white p-8 sm:p-10 shadow-[0_4px_8px_rgba(7,90,156,0.06)]">
            <h2 className="mb-5 text-center text-[28px] font-bold leading-tight text-[#075A9C]">
              Đăng ký tài khoản mới
            </h2>

            <form noValidate onSubmit={handleRegister}>
              <div className="space-y-3.5">
                <RegisterField
                  id="fullName"
                  label="HỌ VÀ TÊN"
                  icon={FiUser}
                  placeholder="Ví dụ: Nguyễn Minh Anh"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  autoComplete="name"
                />
                <RegisterField
                  id="phone"
                  label="SỐ ĐIỆN THOẠI"
                  icon={FiPhone}
                  type="tel"
                  placeholder="Ví dụ: 0912839123"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  autoComplete="tel"
                />
                <RegisterField
                  id="email"
                  label={
                    <>
                      EMAIL <span className="font-normal">(tùy chọn)</span>
                    </>
                  }
                  icon={FiMail}
                  type="email"
                  placeholder="Ví dụ: minhanh@gmail.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                />
                <RegisterField
                  id="username"
                  label="TÊN ĐĂNG NHẬP"
                  icon={FiAtSign}
                  placeholder="Ví dụ: minhanh_cus"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  autoComplete="username"
                />
                <RegisterField
                  id="password"
                  label="MẬT KHẨU"
                  icon={FiLock}
                  type={showPassword ? 'text' : 'password'}
                  placeholder={`Tối thiểu ${MIN_PASSWORD_LENGTH} ký tự`}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="new-password"
                  action={
                    <button
                      type="button"
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      onClick={() => setShowPassword((visible) => !visible)}
                      className="shrink-0 text-[#526575] hover:text-[#075A9C]"
                    >
                      {showPassword ? (
                        <FiEyeOff aria-hidden="true" className="h-4 w-4" />
                      ) : (
                        <FiEye aria-hidden="true" className="h-4 w-4" />
                      )}
                    </button>
                  }
                />
                <RegisterField
                  id="confirmPassword"
                  label="XÁC NHẬN MẬT KHẨU"
                  icon={FiCheckCircle}
                  type={showConfirmPassword ? 'text' : 'password'}
                  placeholder="Nhập lại mật khẩu"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  autoComplete="new-password"
                  action={
                    <button
                      type="button"
                      aria-label={
                        showConfirmPassword
                          ? 'Ẩn mật khẩu xác nhận'
                          : 'Hiện mật khẩu xác nhận'
                      }
                      onClick={() =>
                        setShowConfirmPassword((visible) => !visible)
                      }
                      className="shrink-0 text-[#526575] hover:text-[#075A9C]"
                    >
                      {showConfirmPassword ? (
                        <FiEyeOff aria-hidden="true" className="h-4 w-4" />
                      ) : (
                        <FiEye aria-hidden="true" className="h-4 w-4" />
                      )}
                    </button>
                  }
                />
              </div>

              <label className="mt-3 flex cursor-pointer items-start gap-2 text-sm text-[#526575]">
                <input
                  type="checkbox"
                  checked={agreeTerms}
                  onChange={(event) => setAgreeTerms(event.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#DCECF8] accent-[#0D8BEA]"
                />
                <span>
                  Tôi đồng ý với{' '}
                  <span className="font-semibold text-[#0D8BEA]">
                    Điều khoản dịch vụ
                  </span>{' '}
                  và{' '}
                  <span className="font-semibold text-[#0D8BEA]">
                    Chính sách bảo mật
                  </span>{' '}
                  của Grand Hotel.
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0D8BEA] text-base font-semibold text-white hover:bg-[#075A9C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#075A9C] disabled:cursor-wait disabled:opacity-70"
              >
                <FiUser aria-hidden="true" className="h-4 w-4" />
                {submitting ? 'Đang tạo tài khoản...' : 'Hoàn tất đăng ký'}
              </button>
            </form>

            <div className="my-4 flex items-center gap-3 text-sm text-[#526575]">
              <span className="h-px flex-1 bg-[#DCECF8]" />
              <span className="shrink-0">Hoặc đăng ký nhanh với</span>
              <span className="h-px flex-1 bg-[#DCECF8]" />
            </div>

            <button
              type="button"
              className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-[#DCECF8] bg-white text-sm font-semibold text-[#526575] shadow-[0_1px_1px_rgba(0,0,0,0.05)]"
            >
              <FcGoogle aria-hidden="true" className="h-4 w-4" />
              Tiếp tục với tài khoản Google
            </button>

            <p className="mt-5 border-t border-[#DCECF8] pt-5 text-center text-sm text-[#526575]">
              Bạn đã có tài khoản Grand Hotel?{' '}
              <Link
                to={loginLink}
                className="font-semibold text-[#0D8BEA] hover:underline"
              >
                Đăng nhập ngay
              </Link>
            </p>
          </div>
        </main>

        <p className="mt-4 text-center text-sm text-[#526575]">
          Nhân sự khách sạn vui lòng sử dụng tài khoản công vụ được cấp bởi Ban
          Quản lý.
        </p>
      </section>

      {toast && <ToastNotification message={toast.message} type={toast.type} />}
    </div>
  );
}

export default RegisterPage;
