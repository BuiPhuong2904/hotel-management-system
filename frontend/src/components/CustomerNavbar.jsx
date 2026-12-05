import { useEffect, useRef, useState } from 'react';
import { FiChevronDown, FiLogOut, FiUser } from 'react-icons/fi';
import { FaHotel } from 'react-icons/fa';
import { Link, useLocation } from 'react-router-dom';
import LanguageToggle from './LanguageToggle';
import { useLanguage } from '../context/useLanguage';

function CustomerNavbar({ customer, onLogout }) {
  const { t } = useLanguage();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const { pathname } = useLocation();
  const customerName = customer?.FullName || customer?.fullName || customer?.name
    || customer?.Username || customer?.username || t('Khách hàng');
  const customerInitials = customerName.trim().split(/\s+/).slice(-2)
    .map((part) => part[0]).join('').toLocaleUpperCase('vi');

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

  const accountLinkClass = (path) => (
    `flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold ${
      pathname === path
        ? 'bg-[#E8F5FF] text-[#075A9C]'
        : 'text-[#526575] hover:bg-[#F7FBFF]'
    }`
  );

  return (
    <header className="sticky top-0 z-40 border-b border-[#DCECF8] bg-white/95 shadow-[0_2px_5px_rgba(7,90,156,0.04)] backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-360 items-center justify-between gap-2 px-2 py-5.5 sm:gap-4 sm:px-8">
        <Link to="/" className="flex shrink-0 items-center gap-1 text-[#075A9C] sm:gap-2" aria-label={t('Grand Hotel - Trang chủ')}>
          <FaHotel aria-hidden="true" className="h-5 w-5" />
          <span className="text-lg leading-normal font-bold sm:text-[20px]">Grand Hotel</span>
        </Link>
        <nav aria-label={t('Điều hướng chính')} className="hidden items-center gap-8 lg:flex">
          <Link to="/" className="text-sm font-semibold text-[#526575]">{t('Trang chủ')}</Link>
          <Link to="/rooms" className="text-sm font-bold text-[#0D8BEA]">{t('Phòng nghỉ')}</Link>
          <Link to="/#facilities" className="text-sm font-semibold text-[#526575]">{t('Tiện ích')}</Link>
          <Link to="/#about" className="text-sm font-semibold text-[#526575]">{t('Về chúng tôi')}</Link>
          <Link to="/#contact" className="text-sm font-semibold text-[#526575]">{t('Liên hệ')}</Link>
        </nav>
        <div className="flex shrink-0 items-center gap-1 sm:gap-4">
          <LanguageToggle />
          {customer ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                aria-label={customerName}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((open) => !open)}
                className="inline-flex min-h-10 max-w-36 items-center gap-2 rounded-full border border-[#DCECF8] bg-white px-2 text-sm font-semibold text-[#075A9C] shadow-[0_1px_1px_rgba(0,0,0,0.05)] sm:min-h-12 sm:max-w-none sm:gap-2.5 sm:px-3"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E8F5FF] text-xs font-bold text-[#075A9C]">
                  {customerInitials}
                </span>
                <span className="hidden max-w-40 truncate sm:inline">{customerName}</span>
                <FiChevronDown aria-hidden="true" className="hidden h-4 w-4 shrink-0 sm:block" />
              </button>
              {menuOpen && (
                <div role="menu" className="absolute right-0 mt-2 w-56 rounded-xl border border-[#DCECF8] bg-white p-2 shadow-lg">
                  <Link role="menuitem" to="/profile" onClick={() => setMenuOpen(false)} className={accountLinkClass('/profile')}>
                    <FiUser aria-hidden="true" />{t('Thông tin tài khoản')}
                  </Link>
                  <Link role="menuitem" to="/my-bookings" onClick={() => setMenuOpen(false)} className={accountLinkClass('/my-bookings')}>
                    {t('Lịch sử đặt phòng')}
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onLogout();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-[#526575] hover:bg-[#F7FBFF]"
                  >
                    <FiLogOut aria-hidden="true" />{t('Đăng xuất')}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link to="/login" aria-label={t('Đăng nhập')} className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-sm font-bold text-[#075A9C] sm:h-auto sm:w-auto sm:rounded-none">
              <FiUser aria-hidden="true" className="h-4 w-4 sm:hidden" />
              <span className="hidden sm:inline">{t('Đăng nhập')}</span>
            </Link>
          )}
          <Link to="/rooms" className="inline-flex min-h-9 items-center justify-center rounded-lg bg-[#0D8BEA] px-2 text-sm font-bold text-white sm:min-h-10 sm:px-5">
            {t('Đặt phòng')}
          </Link>
        </div>
      </div>
    </header>
  );
}

export default CustomerNavbar;
