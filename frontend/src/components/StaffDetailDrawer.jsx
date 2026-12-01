import { useEffect } from 'react';
import { FiKey, FiTrash2, FiX } from 'react-icons/fi';
import { getCustomerInitials } from '../utils/customerUtils';

function StaffDetailDrawer({
  staff,
  loadingDetail = false,
  isSelf = false,
  canDelete = false,
  busy = false,
  nestedModalOpen = false,
  onClose,
  onToggleStatus,
  onResetPassword,
  onDelete,
}) {
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !nestedModalOpen) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [nestedModalOpen, onClose]);

  const initials = getCustomerInitials(staff.name);
  const isActive = staff.status === 'Đang hoạt động';
  const activityLogs = staff.activityLogs || [];

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-black/20"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="staff-detail-title"
        className="flex h-full w-full max-w-[600px] flex-col border-l border-[#DCECF8] bg-white px-6 shadow-[-12px_0_24px_rgba(0,0,0,0.12)] motion-safe:animate-[service-usage-drawer-in_220ms_ease-out]"
      >
        <header className="flex shrink-0 items-center gap-4 border-b border-[#DCECF8] py-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#E8F5FF] text-2xl font-semibold text-[#075A9C]">
            {initials}
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <h2
                id="staff-detail-title"
                className="truncate text-[28px] font-bold leading-tight text-[#075A9C]"
              >
                {staff.name}
              </h2>
              <span
                className={`inline-flex min-h-6 items-center rounded-full border px-3 text-sm font-semibold ${
                  staff.role === 'Quản trị viên'
                    ? 'border-[#075A9C] bg-[#075A9C] text-white'
                    : 'border-[#0D8BEA] bg-white text-[#0D8BEA]'
                }`}
              >
                {staff.role}
              </span>
            </div>
            <p className="truncate text-sm text-[#526575]">
              {staff.email}
              {staff.username ? ` · @${staff.username}` : ''}
            </p>
          </div>
          <button
            type="button"
            aria-label="Đóng chi tiết nhân viên"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#526575] hover:bg-[#F7FBFF]"
          >
            <FiX aria-hidden="true" className="h-5 w-5" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto py-4">
          <div className="flex flex-col gap-4">
            <section className="overflow-hidden rounded-xl border border-[#DCECF8]">
              <h3 className="border-b border-[#DCECF8] bg-[#F7FBFF] px-4 py-[10px] text-sm font-semibold text-[#075A9C]">
                THÔNG TIN CÁ NHÂN
              </h3>
              <dl className="px-4 py-1 text-sm">
                <div className="flex items-center justify-between gap-4 border-b border-[#DCECF8] py-1">
                  <dt className="text-[#526575]">Số điện thoại:</dt>
                  <dd className="text-right text-[#075A9C]">{staff.phone || '—'}</dd>
                </div>
                <div className="flex items-center justify-between gap-4 border-b border-[#DCECF8] py-1">
                  <dt className="text-[#526575]">CCCD/Hộ chiếu:</dt>
                  <dd className="text-right text-[#075A9C]">{staff.identification || '—'}</dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-1">
                  <dt className="text-[#526575]">Trạng thái:</dt>
                  <dd className="text-right text-[#075A9C]">{staff.status}</dd>
                </div>
              </dl>
            </section>

            <section className="flex flex-col gap-2 rounded-xl border border-[#DCECF8] bg-[#F7FBFF] px-4 py-3 text-sm">
              <h3 className="font-semibold text-[#075A9C]">GHI CHÚ HỒ SƠ</h3>
              <p className="leading-5 text-[#526575]">
                {staff.note || 'Chưa có ghi chú hồ sơ.'}
              </p>
            </section>

            <section className="grid grid-cols-2 rounded-xl border border-[#DCECF8] bg-[#F7FBFF] p-4">
              <div className="flex min-w-0 flex-col gap-1 border-r border-[#DCECF8] pr-4">
                <h3 className="text-sm font-semibold text-[#526575]">VAI TRÒ</h3>
                <p className="text-base font-semibold text-[#075A9C]">{staff.role}</p>
              </div>
              <div className="flex min-w-0 flex-col gap-1 pl-4">
                <h3 className="text-sm font-semibold text-[#526575]">PHẠM VI TRUY CẬP</h3>
                <p className="text-base font-semibold text-[#075A9C]">{staff.accessScope}</p>
              </div>
            </section>

            <section className="overflow-hidden rounded-xl border border-[#DCECF8]">
              <h3 className="border-b border-[#DCECF8] bg-[#F7FBFF] px-4 py-[10px] text-sm font-semibold text-[#075A9C]">
                NHẬT KÝ HOẠT ĐỘNG
              </h3>
              {loadingDetail && !staff.activityLogs ? (
                <p className="px-4 py-3 text-sm text-[#526575]">Đang tải nhật ký hoạt động...</p>
              ) : activityLogs.length ? (
                <ul className="divide-y divide-[#DCECF8]">
                  {activityLogs.map((log) => (
                    <li
                      key={`${log.action}-${log.date}`}
                      className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2 text-sm"
                    >
                      <span className="font-semibold text-[#526575]">{log.action}</span>
                      <span className="text-[#526575]">{log.date}</span>
                      <span className="ml-auto inline-flex min-h-6 items-center whitespace-nowrap rounded-full bg-[#2E8B57] px-[10px] py-[2px] text-sm font-semibold text-white">
                        {log.status}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-4 py-3 text-sm text-[#526575]">
                  Chưa có nhật ký hoạt động.
                </p>
              )}
            </section>
          </div>
        </div>

        <footer className="flex shrink-0 flex-col gap-3 border-t border-[#DCECF8] py-4">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onResetPassword(staff)}
              disabled={busy}
              className="flex h-10 items-center justify-center gap-2 rounded-lg border border-[#DCECF8] bg-[#F7FBFF] px-3 text-sm font-semibold text-[#526575] hover:bg-[#E8F5FF] disabled:opacity-60"
            >
              <FiKey aria-hidden="true" className="h-4 w-4" />
              Cấp lại mật khẩu
            </button>
            <button
              type="button"
              onClick={() => onToggleStatus(staff)}
              disabled={busy || isSelf}
              title={isSelf ? 'Không thể tự khóa tài khoản của chính mình' : undefined}
              className={`h-10 rounded-lg border px-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${
                isActive
                  ? 'border-[#D9534F] bg-white text-[#D9534F] hover:bg-[#F7FBFF]'
                  : 'border-[#2E8B57] bg-white text-[#2E8B57] hover:bg-[#F7FBFF]'
              }`}
            >
              {isActive ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
            </button>
          </div>
          {canDelete && !isSelf && (
            <button
              type="button"
              onClick={() => onDelete(staff)}
              disabled={busy}
              className="flex items-center justify-center gap-2 self-center text-sm font-semibold text-[#D9534F] hover:underline disabled:opacity-60"
            >
              <FiTrash2 aria-hidden="true" className="h-4 w-4" />
              Xóa tài khoản
            </button>
          )}
        </footer>
      </aside>
    </div>
  );
}

export default StaffDetailDrawer;
