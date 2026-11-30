import { useEffect, useState } from 'react';
import { FiAlertTriangle, FiCheck, FiCopy, FiX } from 'react-icons/fi';

/**
 * Hiển thị tên đăng nhập + mật khẩu tạm khi hệ thống không gửi được email
 * (tài khoản không có email hoặc chưa cấu hình SMTP) để người thao tác bàn giao trực tiếp.
 */
function CredentialsModal({ name, credentials, onClose }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(
        `Tên đăng nhập: ${credentials.username}\nMật khẩu tạm thời: ${credentials.temporaryPassword}`,
      );
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/30 p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="credentials-title"
        className="flex w-full max-w-[440px] flex-col gap-5 rounded-xl bg-white p-6 shadow-[0_12px_24px_rgba(0,0,0,0.2)]"
      >
        <header className="flex items-start justify-between gap-4">
          <h2 id="credentials-title" className="text-[28px] font-bold leading-tight text-[#075A9C]">
            Thông tin đăng nhập
          </h2>
          <button
            type="button"
            aria-label="Đóng"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#526575] hover:bg-[#F7FBFF]"
          >
            <FiX aria-hidden="true" className="h-5 w-5" />
          </button>
        </header>

        {/* Vàng nhấn #FFC542 chỉ làm viền/nền; chữ dùng xanh đậm để đủ tương phản */}
        <p className="flex gap-2 rounded-lg border border-[#FFC542] bg-[#FFC542]/15 p-3 text-sm leading-5 text-[#075A9C]">
          <FiAlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          {/* Bọc chữ trong một span: con trực tiếp của flex sẽ bị tách thành từng cột */}
          <span>
            Không gửi được email cho <strong className="font-bold">{name}</strong>. Hãy bàn
            giao mật khẩu tạm này trực tiếp và nhắc người dùng đổi mật khẩu sau khi đăng nhập.
            Mật khẩu chỉ hiển thị một lần.
          </span>
        </p>

        <dl className="overflow-hidden rounded-xl border border-[#DCECF8] text-sm">
          <div className="flex items-center justify-between gap-4 border-b border-[#DCECF8] px-4 py-2">
            <dt className="text-[#526575]">Tên đăng nhập</dt>
            <dd className="font-semibold text-[#075A9C]">{credentials.username}</dd>
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-2">
            <dt className="text-[#526575]">Mật khẩu tạm thời</dt>
            <dd className="font-mono text-base font-semibold tracking-wider text-[#0D8BEA]">
              {credentials.temporaryPassword}
            </dd>
          </div>
        </dl>

        <footer className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={copy}
            className="flex h-10 items-center gap-2 rounded-lg border border-[#DCECF8] bg-[#F7FBFF] px-4 text-sm font-semibold text-[#526575] hover:bg-[#E8F5FF]"
          >
            {copied ? (
              <FiCheck aria-hidden="true" className="h-4 w-4 text-[#2E8B57]" />
            ) : (
              <FiCopy aria-hidden="true" className="h-4 w-4" />
            )}
            {copied ? 'Đã sao chép' : 'Sao chép'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-lg bg-[#0D8BEA] px-4 text-sm font-semibold text-white hover:bg-[#075A9C]"
          >
            Đã bàn giao
          </button>
        </footer>
      </section>
    </div>
  );
}

export default CredentialsModal;
