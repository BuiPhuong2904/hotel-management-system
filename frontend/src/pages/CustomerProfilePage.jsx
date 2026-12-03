import { useEffect, useState } from 'react';
import { FiLock, FiSave, FiUser } from 'react-icons/fi';
import { Link, useNavigate } from 'react-router-dom';
import CustomerNavbar from '../components/CustomerNavbar';
import ToastNotification from '../components/ToastNotification';
import { fetchCurrentUser, logout as logoutSession } from '../services/authService';
import { changeMyPassword, updateMyProfile } from '../services/userService';
import { getCustomerUser } from '../utils/auth';
import { useLanguage } from '../context/useLanguage';

const emptyProfile = {
  FullName: '',
  Phone: '',
  Email: '',
  Username: '',
};

const getByteLength = (value) => new TextEncoder().encode(value).length;

function CustomerProfilePage() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [customer, setCustomer] = useState(getCustomerUser);
  const [profile, setProfile] = useState(emptyProfile);
  const [password, setPassword] = useState({
    CurrentPassword: '',
    NewPassword: '',
    ConfirmPassword: '',
  });
  const [loading, setLoading] = useState(true);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loadError, setLoadError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    let active = true;

    fetchCurrentUser()
      .then((user) => {
        if (!active) return;
        setCustomer(user);
        setProfile({
          FullName: user.FullName || '',
          Phone: user.Phone || '',
          Email: user.Email || '',
          Username: user.Username || '',
        });
      })
      .catch((error) => {
        if (!active) return;
        const message = error.response?.data?.message
          || error.message
          || 'Không thể tải thông tin tài khoản.';
        setLoadError(message);
        setToast({ message, type: 'error' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [loadAttempt]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const logout = () => {
    logoutSession();
    navigate('/');
  };

  const updateProfileField = (event) => {
    const { name, value } = event.target;
    setProfile((current) => ({ ...current, [name]: value }));
  };

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    const fullName = profile.FullName.trim();
    const phone = profile.Phone.trim();
    const email = profile.Email.trim();
    const normalizedPhone = phone.replace(/[\s.\-()]/g, '');

    if (!fullName || fullName.length > 100) {
      setToast({ message: t('Họ tên bắt buộc và tối đa 100 ký tự.'), type: 'error' });
      return;
    }
    if (!/^\+?\d{9,15}$/.test(normalizedPhone)) {
      setToast({ message: t('Số điện thoại cần có từ 9 đến 15 chữ số.'), type: 'error' });
      return;
    }
    if (email && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 100)) {
      setToast({ message: t('Email không hợp lệ hoặc vượt quá 100 ký tự.'), type: 'error' });
      return;
    }

    setSavingProfile(true);
    try {
      const updated = await updateMyProfile({
        FullName: fullName,
        Phone: phone,
        Email: email,
      });
      setCustomer(updated);
      setProfile({
        FullName: updated.FullName || '',
        Phone: updated.Phone || '',
        Email: updated.Email || '',
        Username: updated.Username || '',
      });
      setToast({ message: t('Đã cập nhật thông tin cá nhân.'), type: 'success' });
    } catch (error) {
      setToast({
        message: error.response?.data?.message || error.message || t('Không thể cập nhật thông tin.'),
        type: 'error',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    if (!password.CurrentPassword) {
      setToast({ message: t('Vui lòng nhập mật khẩu hiện tại.'), type: 'error' });
      return;
    }
    if (password.NewPassword.length < 8 || getByteLength(password.NewPassword) > 72) {
      setToast({ message: t('Mật khẩu mới cần từ 8 ký tự và tối đa 72 byte.'), type: 'error' });
      return;
    }
    if (password.NewPassword !== password.ConfirmPassword) {
      setToast({ message: t('Mật khẩu xác nhận không khớp.'), type: 'error' });
      return;
    }

    setChangingPassword(true);
    try {
      const message = await changeMyPassword({
        CurrentPassword: password.CurrentPassword,
        NewPassword: password.NewPassword,
      });
      setPassword({ CurrentPassword: '', NewPassword: '', ConfirmPassword: '' });
      setToast({ message: message || t('Đã đổi mật khẩu.'), type: 'success' });
    } catch (error) {
      setToast({
        message: error.response?.data?.message || error.message || t('Không thể đổi mật khẩu.'),
        type: 'error',
      });
    } finally {
      setChangingPassword(false);
    }
  };

  const inputClassName = 'mt-2 min-h-12 w-full rounded-lg border border-[#DCECF8] bg-white px-4 text-sm text-[#526575] outline-none focus:border-[#0D8BEA] focus:ring-2 focus:ring-[#0D8BEA]/20 disabled:bg-[#F7FBFF]';

  return (
    <div className="min-h-screen w-full bg-[#F7FBFF] font-['Open_Sans',sans-serif] text-[#526575]">
      <CustomerNavbar customer={customer} onLogout={logout} />
      <main className="mx-auto w-full max-w-360 px-5 py-6 sm:px-8">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-sm text-[#526575]">
          <Link to="/" className="hover:text-[#0D8BEA]">{t('Trang chủ')}</Link>
          <span aria-hidden="true">›</span>
          <span className="text-[#075A9C]">{t('Thông tin tài khoản')}</span>
        </nav>
        <h1 className="mt-2 text-[32px] font-bold leading-normal text-[#075A9C]">{t('Thông tin tài khoản')}</h1>
        <p className="mt-1 text-base text-[#526575]">
          {t('Quản lý thông tin liên hệ và bảo mật tài khoản Grand Hotel của bạn.')}
        </p>

        {loading ? (
          <section role="status" className="mt-6 rounded-xl border border-[#DCECF8] bg-white p-8 text-center text-sm">
            {t('Đang tải thông tin tài khoản...')}
          </section>
        ) : loadError ? (
          <section role="alert" className="mt-6 rounded-xl border border-[#DCECF8] bg-white p-8 text-center">
            <p className="text-sm text-[#D9534F]">{t(loadError)}</p>
            <button
              type="button"
              onClick={() => {
                setLoadError('');
                setLoading(true);
                setLoadAttempt((attempt) => attempt + 1);
              }}
              className="mt-4 min-h-10 rounded-lg bg-[#0D8BEA] px-5 text-sm font-bold text-white"
            >
              {t('Thử tải lại')}
            </button>
          </section>
        ) : (
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <section aria-labelledby="profile-heading" className="rounded-xl border border-[#DCECF8] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.05)] sm:p-7">
              <div className="flex items-center gap-3">
                <span className="flex size-11 items-center justify-center rounded-xl bg-[#E8F5FF] text-[#075A9C]">
                  <FiUser aria-hidden="true" className="size-5" />
                </span>
                <div>
                  <h2 id="profile-heading" className="text-xl font-bold text-[#075A9C]">{t('Thông tin cá nhân')}</h2>
                  <p className="mt-0.5 text-sm text-[#526575]">{t('Thông tin liên hệ trên hồ sơ khách hàng.')}</p>
                </div>
              </div>
              <form className="mt-6 space-y-4" onSubmit={handleProfileSubmit}>
                <label className="block text-sm font-semibold text-[#526575]">
                  {t('Họ tên')}
                  <input
                    autoComplete="name"
                    required
                    maxLength={100}
                    name="FullName"
                    value={profile.FullName}
                    onChange={updateProfileField}
                    className={inputClassName}
                  />
                </label>
                <label className="block text-sm font-semibold text-[#526575]">
                  {t('Số điện thoại')}
                  <input
                    autoComplete="tel"
                    required
                    inputMode="tel"
                    name="Phone"
                    value={profile.Phone}
                    onChange={updateProfileField}
                    className={inputClassName}
                  />
                </label>
                <label className="block text-sm font-semibold text-[#526575]">
                  {t('Email')}
                  <input
                    autoComplete="email"
                    type="email"
                    maxLength={100}
                    name="Email"
                    value={profile.Email}
                    onChange={updateProfileField}
                    className={inputClassName}
                  />
                </label>
                <label className="block text-sm font-semibold text-[#526575]">
                  {t('Tên đăng nhập')}
                  <input
                    readOnly
                    value={profile.Username}
                    className={`${inputClassName} cursor-not-allowed text-[#8292A0]`}
                  />
                </label>
                <button
                  type="submit"
                  disabled={savingProfile || changingPassword}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#0D8BEA] px-5 text-sm font-bold text-white transition hover:bg-[#075A9C] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <FiSave aria-hidden="true" />
                  {savingProfile ? t('Đang lưu...') : t('Lưu thông tin')}
                </button>
              </form>
            </section>

            <section aria-labelledby="password-heading" className="rounded-xl border border-[#DCECF8] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.05)] sm:p-7">
              <div className="flex items-center gap-3">
                <span className="flex size-11 items-center justify-center rounded-xl bg-[#E8F5FF] text-[#075A9C]">
                  <FiLock aria-hidden="true" className="size-5" />
                </span>
                <div>
                  <h2 id="password-heading" className="text-xl font-bold text-[#075A9C]">{t('Đổi mật khẩu')}</h2>
                  <p className="mt-0.5 text-sm text-[#526575]">{t('Dùng mật khẩu hiện tại để xác nhận thay đổi.')}</p>
                </div>
              </div>
              <form className="mt-6 space-y-4" onSubmit={handlePasswordSubmit}>
                <label className="block text-sm font-semibold text-[#526575]">
                  {t('Mật khẩu hiện tại')}
                  <input
                    autoComplete="current-password"
                    required
                    type="password"
                    value={password.CurrentPassword}
                    onChange={(event) => setPassword((current) => ({ ...current, CurrentPassword: event.target.value }))}
                    className={inputClassName}
                  />
                </label>
                <label className="block text-sm font-semibold text-[#526575]">
                  {t('Mật khẩu mới')}
                  <input
                    autoComplete="new-password"
                    required
                    minLength={8}
                    type="password"
                    value={password.NewPassword}
                    onChange={(event) => setPassword((current) => ({ ...current, NewPassword: event.target.value }))}
                    className={inputClassName}
                  />
                </label>
                <label className="block text-sm font-semibold text-[#526575]">
                  {t('Xác nhận mật khẩu mới')}
                  <input
                    autoComplete="new-password"
                    required
                    minLength={8}
                    type="password"
                    value={password.ConfirmPassword}
                    onChange={(event) => setPassword((current) => ({ ...current, ConfirmPassword: event.target.value }))}
                    className={inputClassName}
                  />
                </label>
                <p className="text-xs text-[#526575]">{t('Mật khẩu cần tối thiểu 8 ký tự.')}</p>
                <button
                  type="submit"
                  disabled={savingProfile || changingPassword}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[#0D8BEA] bg-white px-5 text-sm font-bold text-[#075A9C] transition hover:bg-[#E8F5FF] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <FiLock aria-hidden="true" />
                  {changingPassword ? t('Đang đổi mật khẩu...') : t('Cập nhật mật khẩu')}
                </button>
              </form>
            </section>
          </div>
        )}
      </main>
      <ToastNotification message={toast?.message} type={toast?.type} />
    </div>
  );
}

export default CustomerProfilePage;
