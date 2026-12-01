/**
 * Thẻ thống kê dùng chung cho trang Khách hàng và Nhân viên.
 * Màu nhấn nằm ở ô icon: chữ luôn dùng màu nội dung/xanh đậm để đủ tương phản,
 * kể cả khi màu nhấn là vàng (#FFC542) — vàng không đọc được nếu dùng làm màu chữ trên nền trắng.
 */
function StatCard({ icon: Icon, title, value, unit, note, color, iconColor = '#FFFFFF' }) {
  return (
    <article className="flex min-w-0 items-start gap-4 rounded-xl border border-[#DCECF8] bg-white p-4 shadow-[0_1px_2px_rgba(7,90,156,0.06)]">
      <span
        aria-hidden="true"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
        style={{ backgroundColor: color, color: iconColor }}
      >
        <Icon className="h-5 w-5" />
      </span>
      <div className="flex min-w-0 flex-col">
        <p className="text-sm font-semibold uppercase text-[#526575]">{title}</p>
        <p className="mt-1 flex items-baseline gap-1.5">
          <span className="text-[28px] font-bold leading-9 text-[#075A9C]">
            {String(value).padStart(2, '0')}
          </span>
          <span className="text-sm text-[#526575]">{unit}</span>
        </p>
        <p className="text-sm text-[#526575]">{note}</p>
      </div>
    </article>
  );
}

export default StatCard;
