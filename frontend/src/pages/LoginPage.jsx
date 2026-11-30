import { useEffect, useRef, useState } from 'react';
import { FcGoogle } from 'react-icons/fc';
import {
  FiArrowLeft,
  FiAtSign,
  FiAward,
  FiClock,
  FiEye,
  FiEyeOff,
  FiHome,
  FiLogIn,
  FiLock,
  FiPhone,
  FiSmartphone,
} from 'react-icons/fi';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import ToastNotification from '../components/ToastNotification';
import { getErrorMessage } from '../services/apiClient';
import { login } from '../services/authService';
import { resolvePostLoginPath } from '../utils/auth';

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

// Tài khoản mẫu trong database/Hotel_Management.sql (mật khẩu trùng tên đăng nhập).
// Chỉ có khi chạy `npm run dev`: lúc build, import.meta.env.DEV = false nên danh sách rỗng
// và các tên đăng nhập này không nằm trong file build.
const DEMO_ACCOUNTS = import.meta.env.DEV
  ? [
      { label: 'Admin', username: 'admin' },
      { label: 'Lễ tân', username: 'letan1' },
      { label: 'Khách hàng', username: 'khach_nguyenvana' },
    ]
  : [];

function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState(null);
  const timeoutRef = useRef(null);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    const message =
      searchParams.get('reason') === 'expired'
        ? 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại'
        : searchParams.get('redirect')?.startsWith('/booking')
          ? 'Vui lòng đăng nhập để tiếp tục hoàn tất đặt phòng'
          : null;
    if (!message) return undefined;
    const timer = window.setTimeout(() => {
      setToast({ message, type: 'error' });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [searchParams]);

  const registerLink = searchParams.has('redirect')
    ? `/register?${new URLSearchParams({ redirect: searchParams.get('redirect') }).toString()}`
    : '/register';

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
    }, destination ? 800 : 3000);
  };

  const submitLogin = async (identifier, secret) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const user = await login({ username: identifier, password: secret, rememberMe });
      notify(
        `Đăng nhập thành công! Xin chào ${user.FullName}.`,
        'success',
        resolvePostLoginPath(user.Role, searchParams.get('redirect')),
      );
    } catch (error) {
      setPassword('');
      notify(getErrorMessage(error, 'Đăng nhập thất bại, vui lòng thử lại.'), 'error');
      setSubmitting(false);
    }
  };

  const handleLogin = (event) => {
    event.preventDefault();
    if (!username.trim() || !password) {
      notify(
        'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu!',
        'error',
      );
      return;
    }
    submitLogin(username.trim(), password);
  };

  // Điền sẵn tài khoản mẫu vào form rồi đăng nhập luôn
  const loginAsDemo = (account) => {
    setUsername(account.username);
    setPassword(account.username);
    submitLogin(account.username, account.username);
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-[#F7FBFF] lg:flex-row">
      <section
        className="flex min-h-170 w-full flex-col justify-between bg-[#075A9C] bg-cover bg-center p-8 lg:min-h-screen lg:w-1/2 lg:p-12"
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
              Chào mừng đến với Grand Hotel
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-[#E8F5FF]">
              Trải nghiệm không gian lưu trú sang trọng, đặt phòng trực tuyến
              dễ dàng và tận hưởng trọn vẹn các đặc quyền dành riêng cho thành viên.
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

      <section className="flex min-h-screen w-full flex-col justify-between bg-[#F7FBFF] p-6 lg:w-1/2 lg:p-12">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#526575] hover:text-[#075A9C]"
          >
            <FiArrowLeft aria-hidden="true" className="h-4 w-4" />
            Quay lại trang chủ
          </Link>
        </div>

        <main className="my-auto mx-auto w-full max-w-md py-8">
          <div className="rounded-2xl border border-[#DCECF8] bg-white p-8 shadow-[0_4px_8px_rgba(7,90,156,0.06)]">
            <h2 className="mb-6 text-center text-[28px] font-bold leading-tight text-[#075A9C]">
              Đăng nhập
            </h2>

            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="username"
                  className="block text-sm font-semibold text-[#075A9C]"
                >
                  TÊN ĐĂNG NHẬP <span className="text-[#D9534F]">*</span>
                </label>
                <div className="flex h-10 items-center gap-3 rounded-lg border border-[#DCECF8] bg-white px-3 focus-within:border-[#0D8BEA] focus-within:ring-1 focus-within:ring-[#0D8BEA]">
                  <FiAtSign
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-[#526575]"
                  />
                  <input
                    id="username"
                    name="username"
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    placeholder="Tên đăng nhập, email hoặc số điện thoại..."
                    className="h-full min-w-0 flex-1 border-0 bg-transparent text-sm text-[#075A9C] outline-none placeholder:text-[#526575]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="password"
                  className="block text-sm font-semibold text-[#075A9C]"
                >
                  MẬT KHẨU <span className="text-[#D9534F]">*</span>
                </label>
                <div className="flex h-10 items-center gap-3 rounded-lg border border-[#DCECF8] bg-white px-3 focus-within:border-[#0D8BEA] focus-within:ring-1 focus-within:ring-[#0D8BEA]">
                  <FiLock
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-[#526575]"
                  />
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Nhập mật khẩu..."
                    className="h-full min-w-0 flex-1 border-0 bg-transparent text-sm text-[#075A9C] outline-none placeholder:text-[#526575]"
                  />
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
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 text-sm">
                <label className="inline-flex cursor-pointer items-center gap-2 text-[#526575]">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(event) => setRememberMe(event.target.checked)}
                    className="h-4 w-4 rounded border-[#DCECF8] accent-[#0D8BEA]"
                  />
                  Ghi nhớ đăng nhập
                </label>
                <button
                  type="button"
                  onClick={() => navigate('/forgot-password')}
                  className="font-semibold text-[#0D8BEA] hover:underline"
                >
                  Quên mật khẩu?
                </button>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0D8BEA] text-base font-semibold text-white hover:bg-[#075A9C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#075A9C] disabled:cursor-wait disabled:opacity-70"
              >
                {submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
                <FiLogIn aria-hidden="true" className="h-4 w-4" />
              </button>
            </form>

            <div className="my-4 flex items-center gap-3 text-sm text-[#526575]">
              <span className="h-px flex-1 bg-[#DCECF8]" />
              <span>Hoặc</span>
              <span className="h-px flex-1 bg-[#DCECF8]" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                className="flex h-10 items-center justify-center gap-2 rounded-lg border border-[#DCECF8] bg-white text-sm font-semibold text-[#075A9C] hover:bg-[#F7FBFF]"
              >
                <FcGoogle aria-hidden="true" className="h-4 w-4" />
                Google
              </button>
              <button
                type="button"
                className="flex h-10 items-center justify-center gap-2 rounded-lg border border-[#DCECF8] bg-white text-sm font-semibold text-[#526575] hover:bg-[#F7FBFF]"
              >
                <FiPhone aria-hidden="true" className="h-4 w-4" />
                OTP qua SĐT
              </button>
            </div>

            <p className="mt-6 border-t border-[#DCECF8] pt-5 text-center text-sm text-[#526575]">
              Bạn là khách hàng mới?{' '}
              <Link
                to={registerLink}
                className="font-semibold text-[#0D8BEA] hover:underline"
              >
                Đăng ký tài khoản
              </Link>
            </p>

            {import.meta.env.DEV && (
              <section
                aria-labelledby="demo-login-title"
                className="mt-5 rounded-xl border border-dashed border-[#0D8BEA]/40 bg-[#F7FBFF] p-4"
              >
                <h3 id="demo-login-title" className="text-sm font-semibold text-[#075A9C]">
                  Đăng nhập demo
                </h3>
                <p className="mt-1 text-sm text-[#526575]">
                  Dùng tài khoản mẫu (mật khẩu trùng tên đăng nhập). Chỉ hiện khi chạy dev.
                </p>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {DEMO_ACCOUNTS.map((account) => (
                    <button
                      key={account.username}
                      type="button"
                      disabled={submitting}
                      onClick={() => loginAsDemo(account)}
                      title={`Đăng nhập bằng ${account.username}`}
                      className="h-10 rounded-lg border border-[#DCECF8] bg-white px-2 text-sm font-semibold text-[#075A9C] hover:bg-[#E8F5FF] disabled:cursor-wait disabled:opacity-60"
                    >
                      {account.label}
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        </main>

        <p className="text-center text-sm text-[#526575]">
          Nhân sự khách sạn vui lòng sử dụng tài khoản công vụ được cấp bởi Ban Quản lý.
        </p>
      </section>

      {toast && <ToastNotification message={toast.message} type={toast.type} />}
    </div>
  );
}

export default LoginPage;
