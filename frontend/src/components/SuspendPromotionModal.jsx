import { FiX } from 'react-icons/fi';

function SuspendPromotionModal({ promotion, action = 'suspend', busy, error, onCancel, onConfirm }) {
  if (!promotion) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/20 p-4"
      onMouseDown={(event) => {
        if (!busy && event.target === event.currentTarget) onCancel();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="suspend-promotion-title"
        className="flex w-full max-w-[400px] flex-col gap-6 rounded-xl bg-white p-6 shadow-[0_12px_16px_rgba(0,0,0,0.2)]"
      >
        <header className="flex items-start justify-between gap-3">
          <h2
            id="suspend-promotion-title"
            className="text-2xl font-bold leading-normal text-[#075A9C]"
          >
{action === 'delete' ? 'Xóa mã khuyến mãi?' : action === 'activate' ? 'Kích hoạt lại chiến dịch?' : 'Tạm ngưng chiến dịch?'}
          </h2>
          <button
            type="button"
            aria-label="Đóng"
            disabled={busy} onClick={onCancel}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#526575] hover:bg-[#F7FBFF]"
          >
            <FiX aria-hidden="true" className="h-5 w-5" />
          </button>
        </header>
        <p className="text-sm leading-normal text-[#526575]">
          {action === 'delete' ? 'Xóa mã ' : action === 'activate' ? 'Kích hoạt lại mã ' : 'Tạm ngưng mã '}
          <strong>{promotion.code}</strong>?
        </p>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex w-full flex-wrap items-center justify-end gap-4">
          <button
            type="button"
            disabled={busy} onClick={onCancel}
            className="flex h-[39px] items-center justify-center rounded-lg border border-[#DCECF8] bg-[#F7FBFF] px-4 py-2 text-sm font-bold text-[#526575] hover:bg-[#DCECF8]"
          >
            Hủy bỏ
          </button>
          <button
            type="button"
            disabled={busy} onClick={onConfirm}
            className="flex h-[35px] items-center justify-center rounded-lg bg-[#D9534F] px-4 py-2 text-sm font-bold text-white"
          >
{busy ? 'Đang xử lý…' : action === 'delete' ? 'Xác nhận xóa' : action === 'activate' ? 'Kích hoạt' : 'Tạm ngưng'}
          </button>
        </div>
      </section>
    </div>
  );
}

export default SuspendPromotionModal;
