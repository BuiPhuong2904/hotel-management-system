import { useEffect, useMemo, useState } from 'react';
import {
  FiCalendar,
  FiChevronDown,
  FiChevronLeft,
  FiChevronRight,
  FiDownload,
  FiEdit2,
  FiEye,
  FiLock,
  FiPlus,
  FiRefreshCw,
  FiSearch,
  FiTrash2,
  FiUnlock,
} from 'react-icons/fi';
import PromotionDetailDrawer from '../components/PromotionDetailDrawer';
import AddPromotionModal from '../components/AddPromotionModal';
import EditPromotionModal from '../components/EditPromotionModal';
import SuspendPromotionModal from '../components/SuspendPromotionModal';
import { getPromotionsAPI, getPromotionAPI, savePromotionAPI, changePromotionStatusAPI, deletePromotionAPI } from '../services/promotionService';
import { parsePromotionDate } from '../data/promotions';
import { useSession } from '../utils/auth';
import ToastNotification from '../components/ToastNotification';

const pageSize = 10;

const formatMoney = (value) => `${new Intl.NumberFormat('vi-VN').format(value)} đ`;

const parseFilterDate = (value) => {
  if (!value.trim()) return null;
  return parsePromotionDate(value);
};

function StatisticCard({ label, value, detail, color }) {
  return (
    <section className="flex min-h-34 min-w-0 flex-col gap-2 rounded-xl border border-[#DCECF8] bg-white p-4.25 shadow-[0_1px_1px_rgba(0,0,0,0.05)]">
      <h2 className={`text-sm font-bold ${color}`}>{label}</h2>
      <div className="pt-2">
        <p className={`text-xl font-bold ${color}`}>{value}</p>
        <p className="mt-1 text-xs text-[#526575]">{detail}</p>
      </div>
    </section>
  );
}

function PromotionPage() {
  const [promotions, setPromotions] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Tất cả');
  const [startFilter, setStartFilter] = useState('');
  const [endFilter, setEndFilter] = useState('');
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState(null);
  const [detailAttempt, setDetailAttempt] = useState(0);
  const [selectedId, setSelectedId] = useState(null);
  const [confirmation, setConfirmation] = useState(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [editor, setEditor] = useState(null);
  const session = useSession();
  const [state, setState] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!session) return;
    const controller = new AbortController();
    getPromotionsAPI(controller.signal).then((rows) => {
      if (controller.signal.aborted) return;
      setPromotions(rows);
      setState('ready');
    }).catch((error) => {
      if (controller.signal.aborted) return;
      const status = error.response?.status;
      setState(status === 403 ? 'forbidden' : 'error');
    });
    return () => controller.abort();
  }, [session, attempt]);

  useEffect(() => {
    if (selectedId == null || !session) return;
    const controller = new AbortController();
    getPromotionAPI(selectedId, controller.signal).then((data) => {
      if (!controller.signal.aborted) setDetail({ id: selectedId, data });
    }).catch((error) => {
      if (controller.signal.aborted) return;
      if (error.response?.status === 403) {
        setState('forbidden');
      } else {
        setDetail({ id: selectedId, error: error.response?.status === 404
          ? 'Mã khuyến mãi đã bị xóa hoặc không còn tồn tại.' : 'Không tải được chi tiết khuyến mãi.' });
      }
    });
    return () => controller.abort();
  }, [selectedId, session, detailAttempt]);

  useEffect(() => {
    if (!notice) return undefined;
    const timeoutId = window.setTimeout(() => setNotice(''), 3500);
    return () => window.clearTimeout(timeoutId);
  }, [notice]);

  const selectedPromotion = selectedId == null
    ? null
    : detail?.id === selectedId && detail.data
      ? detail.data
      : promotions.find((promotion) => promotion.id === selectedId) || null;
  const selectedDetail = detail?.id === selectedId ? detail : null;

  function handleWriteError(error) {
    if (error.response?.status === 403) {
      setState('forbidden');
    }
  }

  function openDetail(id) {
    setDetail(null);
    setSelectedId(id);
    setDetailAttempt((value) => value + 1);
  }

  const filteredPromotions = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('vi');
    const from = parseFilterDate(startFilter);
    const to = parseFilterDate(endFilter);

    return promotions.filter((promotion) => {
      const matchesSearch =
        !query ||
        `${promotion.code} ${promotion.note}`
          .toLocaleLowerCase('vi')
          .includes(query);
      const matchesStatus =
        statusFilter === 'Tất cả' || promotion.status === statusFilter;
      const campaignStart = parsePromotionDate(promotion.startDate);
      const campaignEnd = parsePromotionDate(promotion.endDate);
      const matchesFrom = !from || campaignEnd >= from;
      const matchesTo = !to || campaignStart <= to;

      return matchesSearch && matchesStatus && matchesFrom && matchesTo;
    });
  }, [endFilter, promotions, search, startFilter, statusFilter]);

  const pageCount = Math.max(1, Math.ceil(filteredPromotions.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visiblePromotions = filteredPromotions.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );
  const usageTotal = promotions.reduce((total, item) => total + item.usageCount, 0);
  const hasDiscountTotal = promotions.some((item) => Number.isFinite(item.totalDiscounted));
  const discountedTotal = hasDiscountTotal
    ? formatMoney(promotions.reduce(
      (total, item) => total + (Number.isFinite(item.totalDiscounted) ? item.totalDiscounted : 0),
      0,
    ))
    : '—';
  const activeCount = promotions.filter(
    (item) => item.status === 'Đang áp dụng',
  ).length;

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('Tất cả');
    setStartFilter('');
    setEndFilter('');
    setPage(1);
  };

  async function savePromotion(values) {
    let saved;
    try {
      saved = await savePromotionAPI(values);
    } catch (error) {
      handleWriteError(error);
      throw error;
    }
    setDetail((current) => current?.id === saved.id ? { id: saved.id, data: saved } : current);
    setPromotions((rows) => values.id == null ? [saved, ...rows] : rows.map((row) => row.id === saved.id ? saved : row));
    if (values.id == null) {
      setPage(1);
      setNotice(`Đã tạo mã ${saved.code}.`);
    } else {
      setNotice(`Đã cập nhật mã ${saved.code}.`);
    }
  }

  function ask(promotion, action) {
    setActionError('');
    setNotice('');
    setConfirmation({ promotion, action });
  }

  async function confirmAction() {
    if (busy) return;
    setBusy(true);
    setActionError('');
    const { promotion, action } = confirmation;
    try {
      if (action === 'delete') {
        await deletePromotionAPI(promotion.id);
        setPromotions((rows) => rows.filter((row) => row.id !== promotion.id));
        setSelectedId((current) => current === promotion.id ? null : current);
      } else {
        const status = await changePromotionStatusAPI(promotion.id, action === 'activate' ? 'Active' : 'Inactive');
        setPromotions((rows) => rows.map((row) => row.id === promotion.id ? { ...row, status } : row));
      }
      setNotice(action === 'delete' ? 'Đã xóa mã ' + promotion.code : 'Đã cập nhật trạng thái mã ' + promotion.code);
      setConfirmation(null);
      setDetail(null);
      setDetailAttempt((value) => value + 1);
    } catch (error) {
      handleWriteError(error);
      setActionError(error.response?.data?.message || 'Không thực hiện được thao tác. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  }

  const exportCsv = () => {
    const headers = [
      'Mã khuyến mãi',
      'Mức giảm (%)',
      'Giảm tối đa (VNĐ)',
      'Từ ngày',
      'Đến ngày',
      'Trạng thái',
      'Lượt sử dụng',
      'Hạn mức lượt dùng',
      'Ghi chú',
    ];
    const rows = filteredPromotions.map((promotion) => [
      promotion.code,
      promotion.discountPercent,
      promotion.maxDiscount,
      promotion.startDate,
      promotion.endDate,
      promotion.status,
      promotion.usageCount,
      promotion.usageLimit ?? 'Không giới hạn',
      promotion.note,
    ]);
    const escapeCsv = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCsv).join(','))
      .join('\r\n');
    const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'danh-sach-khuyen-mai.csv';
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const dateFilter = (value, setValue, label) => (
    <label className="flex h-10 min-w-0 items-center gap-2 rounded-lg border border-[#DCECF8] bg-white px-3 text-sm text-[#526575] focus-within:border-[#0D8BEA]">
      <span className="shrink-0">{label}:</span>
      <input
        type="text"
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          setPage(1);
        }}
        placeholder="DD/MM/YYYY"
        aria-label={`${label} ngày`}
        className="min-w-0 w-full bg-transparent outline-none placeholder:text-[#526575]/80"
      />
      <FiCalendar aria-hidden="true" className="h-4 w-4 shrink-0" />
    </label>
  );

  if (state === 'forbidden') return <p role="alert" className="text-sm text-[#D9534F]">Cần quyền Admin. <a href="/login?redirect=/promotions">Đăng nhập lại</a></p>;
  const reload = () => {
    setState('loading');
    setAttempt((value) => value + 1);
  };

  return (
    <div className="space-y-6 pb-6">
      {state === 'loading' && <p role="status" className="text-sm text-[#526575]">Đang tải khuyến mãi…</p>}
      {state === 'error' && <p role="alert" className="text-sm text-[#D9534F]">Không tải được danh sách khuyến mãi. <button type="button" onClick={reload}>Thử lại</button></p>}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatisticCard
          label="TỔNG KHUYẾN MÃI"
          value={String(promotions.length).padStart(2, '0')}
          detail="Toàn bộ chiến dịch"
          color="text-[#0D8BEA]"
        />
        <StatisticCard
          label="ĐANG ÁP DỤNG"
          value={String(activeCount).padStart(2, '0')}
          detail="Đang có hiệu lực"
          color="text-[#2E8B57]"
        />
        <StatisticCard
          label="LƯỢT SỬ DỤNG"
          value={usageTotal}
          detail="Tổng số đơn đã áp mã"
          color="text-[#F97316]"
        />
        <StatisticCard
          label="TỔNG CHIẾT KHẤU"
          value={discountedTotal}
          detail="Tổng tiền đã giảm trừ"
          color="text-[#075A9C]"
        />
      </section>

      <section
        aria-label="Bộ lọc khuyến mãi"
        className="flex flex-col gap-3 rounded-xl border border-[#DCECF8] bg-white p-3 sm:p-4"
      >
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex h-10 min-w-55 flex-1 items-center gap-2 rounded-lg border border-[#DCECF8] bg-[#F7FBFF] px-3 text-sm text-[#526575] focus-within:border-[#0D8BEA]">
            <FiSearch aria-hidden="true" className="h-4 w-4 shrink-0" />
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Tìm theo mã khuyến mãi,..."
              aria-label="Tìm theo mã khuyến mãi"
              className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-[#526575]/80"
            />
          </label>
          <button
            type="button"
            onClick={resetFilters}
            aria-label="Làm mới bộ lọc"
            title="Làm mới bộ lọc"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#DCECF8] bg-white text-[#526575] hover:bg-[#F7FBFF]"
          >
            <FiRefreshCw aria-hidden="true" className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="flex h-10 items-center justify-center gap-2 rounded-lg border border-[#DCECF8] bg-[#F7FBFF] px-4 text-sm font-bold text-[#0D8BEA] hover:bg-[#E8F5FF]"
          >
            <FiDownload aria-hidden="true" className="h-4 w-4" />
            Xuất Excel
          </button>
          <button
            type="button"
            disabled={state !== 'ready' || busy}
            onClick={() => setEditor({})}
            className="flex h-10 items-center justify-center gap-2 rounded-lg bg-[#0D8BEA] px-4 text-sm font-bold text-white hover:bg-[#075A9C] disabled:opacity-50"
          >
            <FiPlus aria-hidden="true" className="h-4 w-4" />
            Thêm khuyến mãi
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex h-10 min-w-38.75 items-center gap-2 rounded-lg border border-[#DCECF8] bg-white px-3 focus-within:border-[#0D8BEA]">
            <select
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(1);
              }}
              aria-label="Lọc theo trạng thái"
              className="h-full min-w-0 flex-1 appearance-none bg-transparent text-sm text-[#526575] outline-none"
            >
              <option value="Tất cả">Trạng thái: Tất cả</option>
              <option value="Đang áp dụng">Đang áp dụng</option>
              <option value="Tạm ngưng">Tạm ngưng</option>
            </select>
            <FiChevronDown
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-[#526575]"
            />
          </label>
          {dateFilter(startFilter, setStartFilter, 'Từ')}
          {dateFilter(endFilter, setEndFilter, 'Đến')}
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-[#DCECF8] bg-white">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCECF8] px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-[#075A9C]">
              Danh sách mã khuyến mãi
            </h2>
            <span className="rounded bg-[#E8F5FF] px-2 py-0.5 text-xs font-semibold text-[#0D8BEA]">
              {filteredPromotions.length} kết quả
            </span>
          </div>
          <p className="text-xs text-[#526575]">Sắp xếp: Thứ tự tăng dần</p>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full min-w-232.5 table-fixed border-collapse text-sm text-[#526575]">
            <colgroup>
              <col className="w-[5%]" />
              <col className="w-[20%]" />
              <col className="w-[12%]" />
              <col className="w-[15%]" />
              <col className="w-[23%]" />
              <col className="w-[13%]" />
              <col className="w-[12%]" />
            </colgroup>
            <thead className="border-b-2 border-[#DCECF8] bg-[#F8FAFC] text-sm font-bold text-[#526575]">
              <tr>
                <th scope="col" className="whitespace-nowrap px-3 py-3 text-center">#</th>
                <th scope="col" className="whitespace-nowrap px-3 py-3 text-left">MÃ KHUYẾN MÃI</th>
                <th scope="col" className="whitespace-nowrap px-3 py-3 text-center">MỨC GIẢM</th>
                <th scope="col" className="whitespace-nowrap px-3 py-3 text-right">GIẢM TỐI ĐA</th>
                <th scope="col" className="whitespace-nowrap px-3 py-3 text-center">THỜI GIAN ÁP DỤNG</th>
                <th scope="col" className="whitespace-nowrap px-3 py-3 text-center">TRẠNG THÁI</th>
                <th scope="col" className="whitespace-nowrap px-3 py-3 text-center">THAO TÁC</th>
              </tr>
            </thead>
            <tbody>
              {visiblePromotions.map((promotion, index) => {
                const isOpen = selectedId === promotion.id;
                const isActive = promotion.status === 'Đang áp dụng';
                return (
                  <tr
                    key={promotion.id}
                    tabIndex={0}
                    onClick={() => openDetail(promotion.id)}
                    onKeyDown={(event) => {
                      if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
                        event.preventDefault();
                        openDetail(promotion.id);
                      }
                    }}
                    className={`cursor-pointer border-b border-[#DCECF8] text-sm transition-colors ${
                      isOpen ? 'bg-[#E8F5FF]' : 'bg-white hover:bg-[#F7FBFF]'
                    }`}
                  >
                    <td className="whitespace-nowrap px-3 py-2.5 text-center">
                      {(currentPage - 1) * pageSize + index + 1}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-left font-medium">
                      {promotion.code}
                      <div className="text-xs font-normal text-[#526575]">
                        Đã dùng {promotion.usageCount} · Hạn mức: {promotion.usageLimit ?? 'Không giới hạn'}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-center">
                      {promotion.discountPercent}%
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right">
                      {formatMoney(promotion.maxDiscount)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-center">
                      {promotion.startDate} - {promotion.endDate}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-center">
                      <span
                        className={`inline-flex h-6 items-center rounded-full px-2.5 text-sm text-white ${
                          isActive ? 'bg-[#2E8B57]' : 'bg-[#526575]'
                        }`}
                      >
                        {promotion.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          aria-label={`Xem chi tiết ${promotion.code}`}
                          title="Xem chi tiết"
                          onClick={(event) => {
                            event.stopPropagation();
                            openDetail(promotion.id);
                          }}
                          className="rounded p-1 text-[#526575] hover:bg-[#DCECF8]"
                        >
                          <FiEye aria-hidden="true" className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Chỉnh sửa ${promotion.code}`}
                          title="Chỉnh sửa"
                          onClick={(event) => {
                            event.stopPropagation();
                            setEditor(promotion);
                          }}
                          className="rounded p-1 text-[#0D8BEA] hover:bg-[#E8F5FF]"
                        >
                          <FiEdit2 aria-hidden="true" className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={isActive ? `Tạm ngưng ${promotion.code}` : `Kích hoạt ${promotion.code}`}
                          title={isActive ? 'Tạm ngưng' : 'Kích hoạt lại'}
                          onClick={(event) => {
                            event.stopPropagation();
                            ask(promotion, isActive ? 'suspend' : 'activate');
                          }}
                          className={`rounded p-1 hover:bg-[#F7FBFF] ${
                            isActive ? 'text-[#D9534F]' : 'text-[#2E8B57]'
                          }`}
                        >
                          {isActive
                            ? <FiLock aria-hidden="true" className="h-4 w-4" />
                            : <FiUnlock aria-hidden="true" className="h-4 w-4" />}
                        </button>
                        <button
                          type="button"
                          aria-label={`Xóa ${promotion.code}`}
                          title="Xóa"
                          onClick={(event) => {
                            event.stopPropagation();
                            ask(promotion, 'delete');
                          }}
                          className="rounded p-1 text-[#D9534F] hover:bg-[#F7FBFF]"
                        >
                          <FiTrash2 aria-hidden="true" className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {visiblePromotions.length === 0 && (
                <tr>
                  <td
                    colSpan="7"
                    className="bg-white px-4 py-8 text-center text-sm text-[#526575]"
                  >
                    Không tìm thấy mã khuyến mãi phù hợp.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="space-y-1 px-4 py-2 text-center">
          <nav
            aria-label="Phân trang danh sách khuyến mãi"
            className="flex items-center justify-center gap-1"
          >
            <button
              type="button"
              aria-label="Trang trước"
              disabled={currentPage === 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="flex h-8 w-8 items-center justify-center rounded text-[#526575] hover:bg-[#F7FBFF] disabled:opacity-50"
            >
              <FiChevronLeft aria-hidden="true" className="h-4 w-4" />
            </button>
            {Array.from({ length: pageCount }, (_, index) => index + 1).map(
              (pageNumber) => (
                <button
                  key={pageNumber}
                  type="button"
                  aria-current={pageNumber === currentPage ? 'page' : undefined}
                  onClick={() => setPage(pageNumber)}
                  className={`flex h-8 min-w-8 items-center justify-center rounded px-2 text-sm ${
                    pageNumber === currentPage
                      ? 'bg-[#0D8BEA] font-semibold text-white'
                      : 'text-[#526575] hover:bg-[#F7FBFF]'
                  }`}
                >
                  {pageNumber}
                </button>
              ),
            )}
            <button
              type="button"
              aria-label="Trang sau"
              disabled={currentPage === pageCount}
              onClick={() =>
                setPage((current) => Math.min(pageCount, current + 1))
              }
              className="flex h-8 w-8 items-center justify-center rounded text-[#526575] hover:bg-[#F7FBFF] disabled:opacity-50"
            >
              <FiChevronRight aria-hidden="true" className="h-4 w-4" />
            </button>
          </nav>
          <p className="text-xs text-[#526575]">
            Hiển thị{' '}
            {filteredPromotions.length === 0
              ? 0
              : (currentPage - 1) * pageSize + 1}
            -
            {Math.min(currentPage * pageSize, filteredPromotions.length)} trên
            tổng {filteredPromotions.length} mã khuyến mãi
          </p>
        </div>
      </section>

      {editor && (editor.id == null
        ? <AddPromotionModal promotions={promotions} onClose={() => setEditor(null)} onCreate={savePromotion} />
        : <EditPromotionModal promotion={editor} promotions={promotions} onClose={() => setEditor(null)} onSave={savePromotion} />)}
      {confirmation && <SuspendPromotionModal promotion={confirmation.promotion} action={confirmation.action}
        busy={busy} error={actionError} onCancel={() => { if (!busy) setConfirmation(null); }} onConfirm={confirmAction} />}
      {selectedPromotion && (
        <PromotionDetailDrawer
          promotion={selectedPromotion}
          loading={!selectedDetail}
          error={selectedDetail?.error}
          onRetry={() => {
            setDetail(null);
            setDetailAttempt((value) => value + 1);
          }}
          onToggleStatus={(promotion) => ask(promotion, promotion.status === 'Đang áp dụng' ? 'suspend' : 'activate')}
          onClose={() => setSelectedId(null)}
        />
      )}
      <ToastNotification message={notice} type="success" />
    </div>
  );
}

export default PromotionPage;
