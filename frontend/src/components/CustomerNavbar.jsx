import { useEffect, useRef, useState } from 'react';
import { FiChevronDown, FiLogOut, FiUser } from 'react-icons/fi';
import { FaHotel } from 'react-icons/fa';
import { Link, useLocation } from 'react-router-dom';

function CustomerNavbar({ customer, onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const { pathname } = useLocation();
  const customerName = customer?.FullName || customer?.fullName || customer?.name
    || customer?.Username || customer?.username || 'Khách hàng';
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
      <div className="mx-auto flex w-full max-w-360 items-center justify-between gap-4 px-5 py-5.5 sm:px-8">
        <Link to="/" className="flex shrink-0 items-center gap-2 text-[#075A9C]" aria-label="Grand Hotel - Trang chủ">
          <FaHotel aria-hidden="true" className="h-5 w-5" />
          <span className="text-[20px] leading-normal font-bold">Grand Hotel</span>
        </Link>
        <nav aria-label="Điều hướng chính" className="hidden items-center gap-8 lg:flex">
          <Link to="/" className="text-sm font-semibold text-[#526575]">Trang chủ</Link>
          <Link to="/rooms" className="text-sm font-bold text-[#0D8BEA]">Phòng nghỉ</Link>
          <Link to="/#facilities" className="text-sm font-semibold text-[#526575]">Tiện ích</Link>
          <Link to="/#about" className="text-sm font-semibold text-[#526575]">Về chúng tôi</Link>
          <Link to="/#contact" className="text-sm font-semibold text-[#526575]">Liên hệ</Link>
        </nav>
        <div className="flex shrink-0 items-center gap-4">
          {customer ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((open) => !open)}
                className="inline-flex min-h-12 items-center gap-2.5 rounded-full border border-[#DCECF8] bg-white px-3 text-sm font-semibold text-[#075A9C] shadow-[0_1px_1px_rgba(0,0,0,0.05)]"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E8F5FF] text-xs font-bold text-[#075A9C]">
                  {customerInitials}
                </span>
                <span className="hidden max-w-40 truncate sm:inline">{customerName}</span>
                <FiChevronDown aria-hidden="true" className="h-4 w-4 shrink-0" />
              </button>
              {menuOpen && (
                <div role="menu" className="absolute right-0 mt-2 w-56 rounded-xl border border-[#DCECF8] bg-white p-2 shadow-lg">
                  <Link role="menuitem" to="/profile" onClick={() => setMenuOpen(false)} className={accountLinkClass('/profile')}>
                    <FiUser aria-hidden="true" />Thông tin tài khoản
                  </Link>
                  <Link role="menuitem" to="/my-bookings" onClick={() => setMenuOpen(false)} className={accountLinkClass('/my-bookings')}>
                    Lịch sử đặt phòng
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onLogout();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-[#526575] hover:bg-[#F7FBFF]"
                  >
                    <FiLogOut aria-hidden="true" />Đăng xuất
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link to="/login" className="text-sm font-bold text-[#075A9C]">Đăng nhập</Link>
          )}
          <Link to="/rooms" className="inline-flex min-h-10 items-center justify-center rounded-lg bg-[#0D8BEA] px-5 text-sm font-bold text-white">
            Đặt phòng
          </Link>
        </div>
      </div>
    </header>
  );
}

export default CustomerNavbar;
