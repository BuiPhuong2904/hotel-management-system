import { useEffect } from 'react';

/** Hộp thoại xác nhận dùng chung (cấp lại mật khẩu, xóa tài khoản...). */
function ConfirmDialog({
  title,
  children,
  confirmLabel = 'Xác nhận',
  tone = 'danger',
  busy = false,
  onClose,
  onConfirm,
}) {
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [busy, onClose]);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/20 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <section
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        className="flex w-full max-w-[400px] flex-col gap-6 rounded-xl bg-white p-6 shadow-[0_12px_24px_rgba(0,0,0,0.2)]"
      >
        <div className="flex flex-col gap-2">
          <h2 id="confirm-dialog-title" className="text-[28px] font-bold leading-tight text-[#075A9C]">
            {title}
          </h2>
          <div className="text-sm leading-5 text-[#526575]">{children}</div>
        </div>
        <footer className="flex items-center justify-end gap-4">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="h-10 rounded-lg border border-[#DCECF8] bg-[#F7FBFF] px-4 text-sm font-semibold text-[#526575] hover:bg-[#E8F5FF] disabled:opacity-60"
          >
            Hủy bỏ
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`h-10 rounded-lg px-4 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-wait disabled:opacity-60 ${
              tone === 'danger' ? 'bg-[#D9534F]' : 'bg-[#0D8BEA]'
            }`}
          >
            {busy ? 'Đang xử lý...' : confirmLabel}
          </button>
        </footer>
      </section>
    </div>
  );
}

export default ConfirmDialog;
