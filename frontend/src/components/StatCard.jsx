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
        <p className="text-sm font-bold uppercase" style={{ color }}>{title}</p>
        <p className="mt-1 flex items-baseline gap-1.5">
          <span className="text-xl font-bold leading-7" style={{ color }}>
            {String(value).padStart(2, '0')}
          </span>
          <span className="text-xs text-[#526575]">{unit}</span>
        </p>
        <p className="text-xs text-[#526575]">{note}</p>
      </div>
    </article>
  );
}

export default StatCard;
